import { abortable, withAgentSignal, stableToolCallKey } from "./runtime.ts";
import {
  createApiHttpError,
  geminiAvailable,
  isGeminiKeyLimitError,
  withGeminiKeyFailover,
} from "./geminiKeyPool.ts";
import type {
  ToolCardPayload,
  ToolDefinition,
  ToolExecutionResult,
  WebCitation,
} from "./tools/types";
import { TOOL_TRACE_LABELS } from "./tools/labels.ts";

export type AiProvider = "gemini" | "openai" | "anthropic";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AgentRunCallbacks {
  onToken: (chunk: string) => void;
  onToolStart: (info: { id: string; name: string; label: string }) => void;
  onToolResult: (info: {
    id: string;
    name: string;
    summary: string;
    durationMs: number;
    ok: boolean;
  }) => void;
  onCard: (card: ToolCardPayload) => void;
  onCitations: (citations: WebCitation[]) => void;
}

export interface AgentRunParams {
  systemPrompt: string;
  messages: ChatTurn[];
  tools: ToolDefinition[];
  executeTool: (
    name: string,
    args: Record<string, any>
  ) => Promise<ToolExecutionResult>;
  callbacks: AgentRunCallbacks;
  maxSteps?: number;
  signal?: AbortSignal;
  isCommitted?: () => boolean;
}

export interface AgentRunMeta {
  provider: AiProvider;
  model: string;
  toolsUsed: string[];
}

// Active Setova 2026 Gemini ladder
const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash",
];

function getGeminiModelCandidates(): string[] {
  const envModel = process.env.GEMINI_MODEL?.trim();
  const list = envModel
    ? [envModel, ...DEFAULT_GEMINI_MODELS]
    : DEFAULT_GEMINI_MODELS;
  return Array.from(new Set(list));
}

function getOpenAiKey(): string | null {
  const raw = process.env.OPENAI_API_KEY?.trim();
  if (!raw) return null;
  if (raw.toLowerCase().startsWith("openai ")) {
    const stripped = raw.slice("openai ".length).trim();
    return stripped || null;
  }
  return raw;
}

function getAnthropicKey(): string | null {
  const raw = process.env.ANTHROPIC_API_KEY?.trim();
  return raw || null;
}

export function getAvailableProviders(): AiProvider[] {
  const providers: AiProvider[] = [];
  if (geminiAvailable()) providers.push("gemini");
  if (getOpenAiKey()) providers.push("openai");
  if (getAnthropicKey()) providers.push("anthropic");
  return providers;
}

async function readSseStream(
  body: ReadableStream<Uint8Array>,
  onEventData: (data: string) => void
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        onEventData(data);
      }
    }
    if (buffer.trim().startsWith("data:")) {
      const data = buffer.trim().slice(5).trim();
      if (data && data !== "[DONE]") {
        onEventData(data);
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function toGeminiFunctionDeclarations(tools: ToolDefinition[]) {
  return tools.map((t) => {
    const properties: Record<string, any> = {};
    for (const [k, prop] of Object.entries(t.parameters.properties || {})) {
      const convert = (value: any): any => ({
        type: value.type.toUpperCase(),
        ...(value.description ? { description: value.description } : {}),
        ...(value.enum ? { enum: value.enum } : {}),
        ...(value.items ? { items: convert(value.items) } : {}),
        ...(value.properties ? { properties: Object.fromEntries(Object.entries(value.properties).map(([name, schema]) => [name, convert(schema)])) } : {}),
        ...(value.required?.length ? { required: value.required } : {}),
      });
      properties[k] = convert(prop);
    }
    return {
      name: t.name,
      description: t.description,
      parameters: {
        type: "OBJECT",
        properties,
        ...(t.parameters.required?.length
          ? { required: t.parameters.required }
          : {}),
      },
    };
  });
}

async function runGeminiAgentLoop(
  params: AgentRunParams
): Promise<AgentRunMeta> {
  const candidates = getGeminiModelCandidates();
  const maxSteps = params.maxSteps ?? 5;
  const geminiTools =
    params.tools.length > 0
      ? [{ functionDeclarations: toGeminiFunctionDeclarations(params.tools) }]
      : undefined;

  let lastErr: unknown;

  for (let m = 0; m < candidates.length; m += 1) {
    const model = candidates[m];
    const toolsUsed: string[] = [];
    let emittedAnyToken = false;

    try {
      const contents: any[] = params.messages.map((msg) => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }],
      }));

      for (let step = 0; step < maxSteps; step += 1) {
        params.signal?.throwIfAborted();
        const collectedFunctionCalls: Array<{
          rawPart: any;
          name: string;
          args: Record<string, any>;
        }> = [];
        let stepText = "";

        await withGeminiKeyFailover(model, async (apiKey) => {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model
          )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;

          const payload: Record<string, any> = {
            systemInstruction: {
              parts: [{ text: params.systemPrompt }],
            },
            contents,
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 900,
            },
          };
          if (geminiTools && step < maxSteps - 1) {
            payload.tools = geminiTools;
          }

          const res = await fetch(url, {
            method: "POST",
            signal: params.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

          if (!res.ok) {
            const errText = await res.text().catch(() => "");
            throw createApiHttpError(
              `Gemini HTTP ${res.status}: ${errText.slice(0, 300)}`,
              res.status,
              res.headers.get("retry-after")
            );
          }
          if (!res.body) {
            throw createApiHttpError("Gemini returned empty stream body", 502);
          }

          await readSseStream(res.body, (data) => {
            try {
              const parsed = JSON.parse(data);
              const parts = parsed?.candidates?.[0]?.content?.parts;
              if (!Array.isArray(parts)) return;
              for (const part of parts) {
                if (typeof part?.text === "string" && part.text.length > 0) {
                  stepText += part.text;
                  emittedAnyToken = true;
                  params.callbacks.onToken(part.text);
                }
                if (part?.functionCall && typeof part.functionCall.name === "string") {
                  collectedFunctionCalls.push({
                    rawPart: part,
                    name: part.functionCall.name,
                    args:
                      part.functionCall.args &&
                      typeof part.functionCall.args === "object"
                        ? part.functionCall.args
                        : {},
                  });
                }
              }
            } catch {
              // ignore malformed SSE chunk
            }
          });
        });

        // No tool calls -> turn complete!
        if (collectedFunctionCalls.length === 0) {
          if (!emittedAnyToken && !stepText) {
            throw createApiHttpError("Gemini produced no response", 502);
          }
          return { provider: "gemini", model, toolsUsed };
        }

        // Preserve exact model parts (including any thoughtSignature on Gemini 3.x)
        const modelParts: any[] = [];
        if (stepText) modelParts.push({ text: stepText });
        for (const fc of collectedFunctionCalls) {
          modelParts.push(fc.rawPart);
        }
        contents.push({ role: "model", parts: modelParts });

        // Execute requested tools in parallel with trace receipts
        const toolResponseParts: any[] = [];
        await Promise.all(
          collectedFunctionCalls.map(async (fc, idx) => {
            const callId = `tc-${step}-${idx}-${Date.now()}`;
            const label =
              TOOL_TRACE_LABELS[fc.name] || `Running ${fc.name}`;
            params.callbacks.onToolStart({
              id: callId,
              name: fc.name,
              label,
            });
            const startedAt = Date.now();
            const result = await params.executeTool(fc.name, fc.args);
            const durationMs = Date.now() - startedAt;
            toolsUsed.push(fc.name);

            params.callbacks.onToolResult({
              id: callId,
              name: fc.name,
              summary: result.traceSummary,
              durationMs,
              ok: result.ok,
            });

            if (result.card) {
              params.callbacks.onCard(result.card);
            }
            if (result.citations && result.citations.length > 0) {
              params.callbacks.onCitations(result.citations);
            }

            toolResponseParts.push({
              functionResponse: {
                name: fc.name,
                response: {
                  ok: result.ok,
                  result: result.llmOutput,
                },
              },
            });
          })
        );

        contents.push({ role: "user", parts: toolResponseParts });
      }

      return { provider: "gemini", model, toolsUsed };
    } catch (err: any) {
      lastErr = err;
      const status = err?.status;
      if (
        !emittedAnyToken &&
        !params.isCommitted?.() &&
        !params.signal?.aborted &&
        (status === 404 || isGeminiKeyLimitError(err)) &&
        m < candidates.length - 1
      ) {
        console.warn(
          `[basetree:ai] Gemini model ${model} failed (${status || "err"}); trying ${candidates[m + 1]}`
        );
        continue;
      }
      throw err;
    }
  }

  throw lastErr;
}

async function runOpenAiAgentLoop(
  params: AgentRunParams
): Promise<AgentRunMeta> {
  const apiKey = getOpenAiKey();
  if (!apiKey) {
    throw createApiHttpError("OPENAI_API_KEY is not configured", 401);
  }
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-5.6-luna";
  const maxSteps = params.maxSteps ?? 5;
  const toolsUsed: string[] = [];

  const openaiTools =
    params.tools.length > 0
      ? params.tools.map((t) => ({
          type: "function",
          function: {
            name: t.name,
            description: t.description,
            parameters: t.parameters,
          },
        }))
      : undefined;

  const history: any[] = [
    { role: "system", content: params.systemPrompt },
    ...params.messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  for (let step = 0; step < maxSteps; step += 1) {
        params.signal?.throwIfAborted();
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: params.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 900,
        messages: history,
        ...(openaiTools && step < maxSteps - 1 ? { tools: openaiTools } : {}),
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw createApiHttpError(
        `OpenAI HTTP ${res.status}: ${errText.slice(0, 300)}`,
        res.status,
        res.headers.get("retry-after")
      );
    }

    const data = await res.json();
    const msg = data?.choices?.[0]?.message;
    const toolCalls = Array.isArray(msg?.tool_calls) ? msg.tool_calls : [];

    if (toolCalls.length === 0) {
      if (typeof msg?.content === "string" && msg.content.length > 0) {
        params.callbacks.onToken(msg.content);
      }
      return { provider: "openai", model, toolsUsed };
    }

    history.push(msg);

    for (const tc of toolCalls) {
      const fnName = tc?.function?.name || "unknown";
      let fnArgs: Record<string, any> = {};
      try {
        fnArgs = tc?.function?.arguments ? JSON.parse(tc.function.arguments) : {};
      } catch {
        fnArgs = {};
      }
      const callId = tc.id || `oa-${Date.now()}`;
      params.callbacks.onToolStart({
        id: callId,
        name: fnName,
        label: TOOL_TRACE_LABELS[fnName] || `Running ${fnName}`,
      });
      const startedAt = Date.now();
      const result = await params.executeTool(fnName, fnArgs);
      toolsUsed.push(fnName);
      params.callbacks.onToolResult({
        id: callId,
        name: fnName,
        summary: result.traceSummary,
        durationMs: Date.now() - startedAt,
        ok: result.ok,
      });
      if (result.card) params.callbacks.onCard(result.card);
      if (result.citations?.length) params.callbacks.onCitations(result.citations);

      history.push({
        role: "tool",
        tool_call_id: tc.id,
        content: result.llmOutput,
      });
    }
  }

  return { provider: "openai", model, toolsUsed };
}

async function runAnthropicAgentLoop(
  params: AgentRunParams
): Promise<AgentRunMeta> {
  const apiKey = getAnthropicKey();
  if (!apiKey) {
    throw createApiHttpError("ANTHROPIC_API_KEY is not configured", 401);
  }
  const model = process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-6";
  const maxSteps = params.maxSteps ?? 5;
  const toolsUsed: string[] = [];

  const anthropicTools =
    params.tools.length > 0
      ? params.tools.map((t) => ({
          name: t.name,
          description: t.description,
          input_schema: t.parameters,
        }))
      : undefined;

  const history: any[] = params.messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  for (let step = 0; step < maxSteps; step += 1) {
        params.signal?.throwIfAborted();
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: params.signal,
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 900,
        system: params.systemPrompt,
        messages: history,
        ...(anthropicTools && step < maxSteps - 1
          ? { tools: anthropicTools }
          : {}),
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw createApiHttpError(
        `Anthropic HTTP ${res.status}: ${errText.slice(0, 300)}`,
        res.status,
        res.headers.get("retry-after")
      );
    }

    const data = await res.json();
    const blocks = Array.isArray(data?.content) ? data.content : [];
    const toolUseBlocks = blocks.filter((b: any) => b.type === "tool_use");

    if (toolUseBlocks.length === 0) {
      for (const b of blocks) {
        if (b.type === "text" && typeof b.text === "string") {
          params.callbacks.onToken(b.text);
        }
      }
      return { provider: "anthropic", model, toolsUsed };
    }

    history.push({ role: "assistant", content: blocks });

    const resultBlocks: any[] = [];
    for (const tb of toolUseBlocks) {
      const callId = tb.id || `an-${Date.now()}`;
      params.callbacks.onToolStart({
        id: callId,
        name: tb.name,
        label: TOOL_TRACE_LABELS[tb.name] || `Running ${tb.name}`,
      });
      const startedAt = Date.now();
      const result = await params.executeTool(tb.name, tb.input || {});
      toolsUsed.push(tb.name);
      params.callbacks.onToolResult({
        id: callId,
        name: tb.name,
        summary: result.traceSummary,
        durationMs: Date.now() - startedAt,
        ok: result.ok,
      });
      if (result.card) params.callbacks.onCard(result.card);
      if (result.citations?.length) params.callbacks.onCitations(result.citations);

      resultBlocks.push({
        type: "tool_result",
        tool_use_id: tb.id,
        content: result.llmOutput,
      });
    }
    history.push({ role: "user", content: resultBlocks });
  }

  return { provider: "anthropic", model, toolsUsed };
}

/**
 * Runs the server-side multi-step agent turn with Setova's provider precedence:
 * Gemini (multi-key pool + 3.5 -> 3.1 -> 3.8 ladder) -> OpenAI -> Anthropic.
 */
export async function runAgentTurnWithFailover(
  params: AgentRunParams
): Promise<AgentRunMeta> {
  const providers = getAvailableProviders();
  if (providers.length === 0) {
    throw createApiHttpError(
      "No AI provider keys configured. Set GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY in .env.",
      503
    );
  }

  const signal = params.signal || AbortSignal.timeout(55_000);
  const resultCache = new Map<string, Promise<ToolExecutionResult>>();
  let committed = false;
  const emittedCards = new Set<string>();
  const originalExecute = params.executeTool;
  params = {
    ...params, signal, isCommitted: () => committed,
    executeTool: (name, args) => {
      signal.throwIfAborted();
      const key = stableToolCallKey(name, args);
      if (resultCache.has(key)) return resultCache.get(key)!;
      const tool = params.tools.find(item => item.name === name);
      if (!tool) return Promise.resolve({ ok: false, traceSummary: "Tool unavailable", llmOutput: "This tool is not allowed in this request." });
      if (tool && tool.authority !== "read") committed = true;
      const work = withAgentSignal(signal, () => abortable(originalExecute(name, args), signal));
      resultCache.set(key, work);
      return work;
    },
  };
  let lastErr: unknown;
  for (let i = 0; i < providers.length; i += 1) {
    signal.throwIfAborted();
    const provider = providers[i];
    let emitted = false;
    const trackedCallbacks: AgentRunCallbacks = {
      ...params.callbacks,
      onCard: card => { committed = true; const key = JSON.stringify(card); if (!signal.aborted && !emittedCards.has(key)) { emittedCards.add(key); params.callbacks.onCard(card); } },
      onCitations: citations => { committed = true; if (!signal.aborted) params.callbacks.onCitations(citations); },
      onToken: (chunk) => {
        if (signal.aborted) return;
        committed = true;
        emitted = true;
        params.callbacks.onToken(chunk);
      },
    };
    const nextParams = { ...params, callbacks: trackedCallbacks };

    try {
      if (provider === "gemini") return await runGeminiAgentLoop(nextParams);
      if (provider === "openai") return await runOpenAiAgentLoop(nextParams);
      return await runAnthropicAgentLoop(nextParams);
    } catch (err) {
      lastErr = err;
      if (!emitted && !committed && !signal.aborted && i < providers.length - 1) {
        console.warn(
          `[basetree:ai] Provider ${provider} failed before streaming; falling back to ${providers[i + 1]}`
        );
        continue;
      }
      throw err;
    }
  }

  throw lastErr;
}
