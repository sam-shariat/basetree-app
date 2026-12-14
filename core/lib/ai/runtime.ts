import { AsyncLocalStorage } from "node:async_hooks";

export const combineAgentSignals = (signals: AbortSignal[]): AbortSignal => (AbortSignal as unknown as { any: (values: AbortSignal[]) => AbortSignal }).any(signals);
const activeSignal = new AsyncLocalStorage<AbortSignal>();
export const currentAgentSignal = () => activeSignal.getStore();
export const withAgentSignal = <T>(signal: AbortSignal, work: () => T): T => activeSignal.run(signal, work);
export function agentFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const active = activeSignal.getStore();
  const signals = [active, init.signal].filter((signal): signal is AbortSignal => !!signal);
  return fetch(input, { ...init, ...(signals.length ? { signal: combineAgentSignals(signals) } : {}) });
}
export function abortable<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason || new Error("Request stopped."));
    signal.addEventListener("abort", abort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

export function publicAgentError(error: unknown, cancelled = false, hasDraft = false): string {
  if (cancelled) return hasDraft ? "The response stopped or timed out. Your draft has been kept." : "The response stopped or timed out. You can try again.";
  const status = Number((error as any)?.status);
  if (status === 429) return "The assistant is busy. Please try again shortly.";
  return "The assistant could not complete this request. Please try again.";
}
export function stableToolCallKey(name: string, args: unknown): string {
  const canonical = (value: any): any => Array.isArray(value) ? value.map(canonical) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
  return `${name}:${JSON.stringify(canonical(args))}`;
}
