// Isolated development fixture: fake wallet + mocked SSE, never a production auth bypass.
import { useEffect, useRef, useState } from "react";
import { Box, Button, Heading, Stack, Text } from "@chakra-ui/react";
import { WagmiProvider, createConfig, http, useConnect } from "wagmi";
import { injected } from "wagmi/connectors";
import { base } from "viem/chains";
import { useAtom } from "jotai";
import { linksAtom } from "core/atoms";
import { createBlock } from "core/lib/blocks/builder";
import { draftRevision } from "core/lib/studio/proposals";
import StudioAiCopilot from "components/manage/StudioAiCopilot";
import StudioDraftControls from "components/studio/StudioDraftControls";

const testAddress = "0x1111111111111111111111111111111111111111";
let writeAttempts = 0;
const provider = {
  on() {}, removeListener() {},
  async request({ method }: { method: string }) {
    if (["eth_accounts", "eth_requestAccounts"].includes(method)) return [testAddress];
    if (method === "eth_chainId") return "0x2105";
    if (method === "personal_sign") return `0x${"a".repeat(130)}`;
    if (method === "wallet_getPermissions" || method === "wallet_requestPermissions") return [{ parentCapability: "eth_accounts" }];
    writeAttempts++; throw new Error(`QA wallet rejects ${method}`);
  },
};
const config = createConfig({ chains: [base], connectors: [injected({ target: { id: "studio-qa-only", name: "QA wallet (no transactions)", provider: provider as any } })], transports: { [base.id]: http() } });
const initial = { name: "agent-qa.base.eth", title: "Original page", links: [{ ...createBlock("text paragraph"), content: "Original paragraph" }] };

function AgentChecks() {
  const [links, setLinks] = useAtom(linksAtom);
  const [title, setTitle] = useState(initial.title);
  const [ready, setReady] = useState(false);
  const [result, setResult] = useState("QA running");
  const { connectAsync } = useConnect();
  const draft = { ...initial, links, title };
  const current = useRef(draft); current.current = draft;
  useEffect(() => {
    setLinks(initial.links);
    void connectAsync({ connector: config.connectors[0] }).then(() => setReady(true)).catch(error => setResult(`FAIL: ${error.message}`));
  }, [connectAsync, setLinks]);
  useEffect(() => {
    if (!ready) return;
    let cancelled = false, requests = 0, errorCount = 0, stopped = false;
    const savedFetch = window.fetch, savedError = console.error;
    console.error = (...args) => { errorCount++; savedError(...args); };
    window.fetch = async (input, options) => {
      if (String(input) !== "/api/ai/studio-assist") return savedFetch(input, options);
      requests++;
      const body = JSON.parse(String(options?.body));
      if (!body.proof?.signature) throw new Error("Missing signed request envelope");
      if (requests === 4) return new Promise((_, reject) => options?.signal?.addEventListener("abort", () => { stopped = true; reject(new DOMException("Stopped", "AbortError")); }, { once: true }));
      const proposal = { id: `request-${requests}-proposal-1`, schemaVersion: 1, basename: body.name, baseRevision: draftRevision(body.draftProfile), kind: "block_operations", summary: "Improve paragraph", payload: { operations: [{ type: "update", id: body.draftProfile.links[0].id, patch: { content: `Suggested paragraph ${requests}` } }] } };
      return new Response(`event: proposal\ndata: ${JSON.stringify(proposal)}\n\nevent: token\ndata: ${JSON.stringify({ text: "Review this suggestion." })}\n\nevent: done\ndata: {}\n\n`, { headers: { "Content-Type": "text/event-stream" } });
    };
    const wait = (ms = 350) => new Promise(resolve => setTimeout(resolve, ms));
    const assert = (condition: boolean, message: string) => { if (!condition) throw new Error(message); };
    const button = (text: string) => [...document.querySelectorAll("button")].find(button => button.textContent?.trim() === text);
    const click = (text: string) => { const target = button(text); assert(!!target, `Missing ${text}`); target!.click(); };
    const send = async () => {
      const input = document.querySelector<HTMLInputElement>('input[placeholder^="e.g."]')!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "Improve my paragraph");
      input.dispatchEvent(new Event("input", { bubbles: true })); await wait();
      document.querySelector<HTMLButtonElement>('[aria-label="Send to Studio AI"]')!.click(); await wait(800);
    };
    const report = async (pass: boolean, result: string) => {
      if (cancelled) return;
      setResult(result);
      await savedFetch("/api/__studio_qa_report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pass, result, view: "agent", width: document.documentElement.clientWidth, errorCount, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth }) });
    };
    const run = async () => {
      await wait(1000); click("Ask assistant"); await wait(); await send();
      assert(document.body.textContent!.includes("Original paragraph → Suggested paragraph 1"), "Actual before/after diff is missing");
      click("Apply to Draft"); await wait();
      assert(current.current.links[0].content === "Suggested paragraph 1", "Apply failed");
      click("Undo"); await wait();
      assert(current.current.links[0].content === "Original paragraph", "Suggestion undo failed");
      click("Ask assistant"); await wait(); assert(!!button("Applied")?.disabled, "Duplicate application is enabled");
      document.querySelector<HTMLButtonElement>('[aria-label="Clear copilot chat"]')!.click(); await wait(); await send();
      click("Change page manually"); await wait();
      assert(!!button("Apply to Draft")?.disabled, "Stale suggestion remains enabled");
      click("Refresh suggestion"); await wait(800); click("Dismiss"); await wait();
      click("Apply to Draft"); await wait();
      assert(current.current.title === "Manual page title" && current.current.links[0].content === "Suggested paragraph 3", "Refresh lost newer content");
      click("Undo"); await wait();
      assert(current.current.title === "Manual page title" && current.current.links[0].content === "Original paragraph", "Apply was not one reversible draft action");
      click("Ask assistant"); await wait(); await send(); click("Stop response"); await wait();
      assert(stopped, "Stop did not cancel transport");
      assert(writeAttempts === 0, "Suggestion attempted a wallet write");
      assert(errorCount === 0, `Agent UI emitted ${errorCount} console errors`);
      await report(true, "PASS: signed-envelope UI, real diffs, Apply/Undo, duplicate prevention, stale rejection, Refresh/Dismiss, Stop and zero wallet writes (mock wallet/SSE)");
    };
    void run().catch(error => report(false, `FAIL: ${error.message}`));
    return () => { cancelled = true; window.fetch = savedFetch; console.error = savedError; };
  }, [ready]);
  return <Box maxW="900px" mx="auto" p={[3, 6]}><Stack spacing={4}><Heading size="md">Assistant suggestion verification</Heading><Text data-qa-results role="status">{result}</Text><StudioDraftControls scope="8453:agent-qa.base.eth:qa" draft={draft} published={initial} restore={profile => { setTitle(profile.title); setLinks(profile.links); }} /><Text>{title}</Text><Text>{links[0]?.content}</Text><Button h="44px" onClick={() => setTitle("Manual page title")}>Change page manually</Button><StudioAiCopilot domainName={draft.name} draftProfile={draft} onApplyDraft={profile => { setTitle(profile.title); setLinks(profile.links); }} /></Stack></Box>;
}
export default function StudioAgentHarness() { return <WagmiProvider config={config}><AgentChecks /></WagmiProvider>; }
