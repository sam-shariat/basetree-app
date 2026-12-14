// Development wrapper around the real public route, loader, state and renderer.
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import DomainPage from "../../pages/[name]";

export default function PublicProfileHarness(props: any) {
  const { query } = useRouter();
  const [result, setResult] = useState("Checking published blocks…");
  useEffect(() => {
    let cancelled = false, errorCount = 0;
    const original = console.error;
    console.error = (...args) => { errorCount++; original(...args); };
    const controller = new AbortController();
    const wait = () => new Promise(resolve => setTimeout(resolve, 250));
    const report = async (pass: boolean, result: string, count = 0) => {
      if (cancelled) return;
      setResult(result);
      await fetch("/api/__studio_qa_report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pass, result, view: "public", width: document.documentElement.clientWidth, errorCount, blocks: count, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth }) });
    };
    const run = async () => {
      const response = await fetch(`/api/agent/${query.name}/mcp`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_profile_blocks", arguments: {} } }), signal: controller.signal });
      const payload = await response.json();
      if (payload.result?.isError || !payload.result?.content?.[0]?.text) throw new Error("Published block metadata unavailable");
      const text = payload.result.content[0].text;
      const blocks: Array<{ id: string; type: string; title: string }> = JSON.parse(text.slice(text.indexOf("\n") + 1, text.lastIndexOf("\n")));
      if (!blocks.length) throw new Error("No published blocks available for regression check");
      const deadline = Date.now() + 45_000;
      while (!cancelled && Date.now() < deadline) {
        if (blocks.every(block => document.getElementById(`block-${block.id}`))) break;
        await wait();
      }
      if (cancelled) return;
      for (const block of blocks) {
        const node = document.getElementById(`block-${block.id}`);
        if (!node) throw new Error(`Published ${block.type} missing from the actual public page`);
        if (["heading", "simple link"].includes(block.type) && !node.textContent?.toLowerCase().includes(block.title.toLowerCase())) throw new Error(`Published ${block.type} has no visible content`);
      }
      await report(true, `PASS: real public page renders ${blocks.length} published blocks with matching source anchors and visible link/heading content`, blocks.length);
    };
    void run().catch(error => { if (!cancelled) void report(false, `FAIL: ${error.message}`); });
    return () => { cancelled = true; controller.abort(); console.error = original; };
  }, [query.name]);
  return <><DomainPage {...props} /><div data-qa-results role="status" style={{ padding: 16, background: "#10151E", color: "#F4F6FA", fontSize: 13 }}>{result}</div></>;
}
