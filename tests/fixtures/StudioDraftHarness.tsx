// Development QA fixture. Temporarily mounted by the task's local QA procedure; never a production route.
import { useEffect, useRef, useState } from "react";
import { Box, Button, Heading, Stack, Text } from "@chakra-ui/react";
import { useAtom } from "jotai";
import { linksAtom } from "core/atoms";
import { applyBlockOperations, importBlocks } from "core/lib/blocks/model";
import { encodeDraft } from "core/lib/studio/draft";
import StudioDraftControls from "components/studio/StudioDraftControls";
import ManageLinks from "components/manage/ManageLinks";

const initial = {
  name: "studio-qa.base.eth", title: "My page",
  links: importBlocks([
    { type: "simple link", title: "Portfolio", url: "https://example.com/Work", image: "", content: "", styles: { order: 0 } },
    { type: "simple link", title: "Contact", url: "https://example.com/contact", image: "", content: "", styles: { order: 1 } },
  ]),
};

export default function StudioDraftHarness() {
  const [links, setLinks] = useAtom(linksAtom);
  const [ready, setReady] = useState(false);
  const [title, setTitle] = useState(initial.title);
  const [result, setResult] = useState("QA running");
  const currentTitle = useRef(title);
  currentTitle.current = title;
  const state = useRef(links);
  state.current = links;
  useEffect(() => {
    localStorage.setItem("basetree:studio:v1:8453:studio-qa.base.eth:qa-owner", encodeDraft("8453:studio-qa.base.eth:qa-owner", initial, { ...initial, title: "Recovered page" }));
    setLinks(initial.links);
    setReady(true);
  }, [setLinks]);
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    let errorCount = 0;
    const onError = () => { errorCount++; };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onError);
    const wait = (ms = 250) => new Promise(resolve => setTimeout(resolve, ms));
    const click = (text: string) => {
      const button = [...document.querySelectorAll("button")].find(button => button.textContent?.trim() === text);
      if (!button) throw new Error(`Missing button: ${text}`);
      button.click();
    };
    const assert = (condition: boolean, message: string) => { if (!condition) throw new Error(message); };
    const run = async () => {
      await wait(1200);
      click("Recover draft"); await wait();
      assert(currentTitle.current === "Recovered page", "Recovery did not restore the page");
      const firstId = state.current[0].id;
      const blockButton = [...document.querySelectorAll("button")].find(button => button.textContent?.includes("Portfolio") && button.textContent?.toLowerCase().includes("simple link"));
      if (!blockButton) throw new Error("Missing block editor button");
      blockButton.click();
      await wait();
      const input = [...document.querySelectorAll("input")].find(input => input.value === "Portfolio");
      if (!input) throw new Error("Missing controlled title input");
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "Updated portfolio");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await wait();
      assert(state.current[0].title === "Updated portfolio", "Field edits did not reach the draft");
      assert(![...document.querySelectorAll("button")].some(button => button.textContent?.trim() === "Save"), "Unexpected per-block Save");
      click("Undo"); await wait();
      assert(state.current[0].title === "Portfolio", "Undo failed");
      click("Redo"); await wait();
      assert(state.current[0].title === "Updated portfolio", "Redo failed");
      click("Move first to end"); await wait();
      assert(state.current[1].id === firstId && state.current[1].title === "Updated portfolio", "Reorder lost identity or text");
      await wait(700);
      const saved = localStorage.getItem("basetree:studio:v1:8453:studio-qa.base.eth:qa-owner");
      assert(!!saved?.includes("Updated portfolio"), "Local draft not saved");
      let exported: Blob | null = null;
      const originalURL = URL.createObjectURL;
      const originalClick = HTMLAnchorElement.prototype.click;
      try {
        URL.createObjectURL = blob => { exported = blob as Blob; return "blob:qa-export"; };
        HTMLAnchorElement.prototype.click = () => {};
        click("Export draft");
      } finally {
        URL.createObjectURL = originalURL;
        HTMLAnchorElement.prototype.click = originalClick;
      }
      assert(!!exported, "Export did not create a file");
      const exportedDraft = JSON.parse(await (exported as unknown as Blob).text());
      assert(exportedDraft.profile.title === "Recovered page" && exportedDraft.profile.links[1].title === "Updated portfolio", "Export lost draft data");
      assert(document.documentElement.scrollWidth <= innerWidth, "Horizontal overflow");
      if (!cancelled) {
        const result = "PASS: recovery, controlled edits, no block Save, undo, redo, stable reorder, local persistence, export, no horizontal overflow";
        setResult(result);
        await fetch("/api/__studio_qa_report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pass: true, result, width: innerWidth, errorCount, overflow: document.documentElement.scrollWidth > innerWidth }) });
      }
    };
    run().catch(error => { if (!cancelled) { setResult(`FAIL: ${error.message}`); void fetch("/api/__studio_qa_report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pass: false, result: error.message, width: innerWidth, errorCount }) }); } });
    return () => { cancelled = true; window.removeEventListener("error", onError); window.removeEventListener("unhandledrejection", onError); };
  }, [ready]);
  if (!ready) return null;
  const draft = { ...initial, title, links };
  return <Box maxW="900px" mx="auto" p={[3, 6]} bg="var(--bt-bg)" minH="100vh">
    <Stack spacing={4}>
      <Heading size="md">Studio draft foundation</Heading>
      <Text role="status" data-qa-results fontSize="13px">{result}</Text>
      <StudioDraftControls scope="8453:studio-qa.base.eth:qa-owner" draft={draft} published={initial} restore={profile => { setTitle(profile.title); setLinks(profile.links); }} />
      <Button h="44px" onClick={() => setLinks(previous => applyBlockOperations(importBlocks(previous), [{ type: "move", id: previous[0].id! }]))}>Move first to end</Button>
      <ManageLinks json={initial} />
    </Stack>
  </Box>;
}
