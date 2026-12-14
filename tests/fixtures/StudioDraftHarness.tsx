import { loadPublishedTextSnapshot, assertPublishedTextBaseline, SOCIAL_INDEX_RECORD } from "core/lib/studio/publication";
// Development QA fixture. Temporarily mounted by the task's local QA procedure; never a production route.
import { useEffect, useRef, useState } from "react";
import { Box, Button, Heading, Stack, Text } from "@chakra-ui/react";
import { useAtom } from "jotai";
import { linksAtom, aiConfigAtom } from "core/atoms";
import { applyBlockOperations, importBlocks } from "core/lib/blocks/model";
import { encodeDraft } from "core/lib/studio/draft";
import StudioDraftControls from "components/studio/StudioDraftControls";
import ManageLinks from "components/manage/ManageLinks";
import AssistantSetup from "components/studio/AssistantSetup";
import PreviewModal from "components/manage/PreviewModal";

const initial = {
  name: "studio-qa.base.eth", title: "My page",
  links: importBlocks([
    { type: "simple link", title: "Portfolio", url: "https://example.com/Work", image: "", content: "", styles: { order: 0 } },
    { type: "simple link", title: "Contact", url: "https://example.com/contact", image: "", content: "", styles: { order: 1 } },
  ]),
};

export default function StudioDraftHarness() {
  const [links, setLinks] = useAtom(linksAtom);
  const [config] = useAtom(aiConfigAtom);
  const configRef = useRef(config); configRef.current = config;
  const [assistantView, setAssistantView] = useState(false);
  const [ready, setReady] = useState(false);
  const [title, setTitle] = useState(initial.title);
  const [result, setResult] = useState("QA running");
  const currentTitle = useRef(title);
  currentTitle.current = title;
  const state = useRef(links);
  state.current = links;
  useEffect(() => {
    localStorage.setItem("basetree:studio:v1:8453:studio-qa.base.eth:qa-owner", encodeDraft("8453:studio-qa.base.eth:qa-owner", initial, { ...initial, title: "Recovered page" }));
    setAssistantView(new URLSearchParams(location.search).get("view") === "assistant");
    setLinks(initial.links);
    setReady(true);
  }, [setLinks]);
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    let errorCount = 0;
    const originalConsoleError = console.error;
    console.error = (...args) => { errorCount++; originalConsoleError(...args); };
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
    const report = async (result: string) => {
      setResult(result);
      await fetch("/api/__studio_qa_report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pass: result.startsWith("PASS"), result, view: assistantView ? "assistant" : "builder", width: document.documentElement.clientWidth, errorCount, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth }) });
    };
    const run = async () => {
      await wait(1200);
      if (assistantView) {
        const changeInput = async (selector: string, value: string) => {
          const element = document.querySelector<HTMLInputElement>(selector)!;
          assert(!!element, `Missing field ${selector}`);
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(element, value);
          element.dispatchEvent(new Event("input", { bubbles: true })); await wait();
        };
        await changeInput("#assistant-name", "Portfolio assistant");
        await changeInput('[aria-label="Starter question 1"]', "Where can I see your projects?");
        assert(configRef.current.agentName === "Portfolio assistant", "Assistant name did not reach draft");
        const purpose = document.querySelector<HTMLSelectElement>("#assistant-purpose")!;
        purpose.value = "payments"; purpose.dispatchEvent(new Event("change", { bubbles: true })); await wait();
        assert(configRef.current.enabledTools.prepare_payment, "Purpose preset did not enable payments");
        assert(configRef.current.starterPrompts?.[0] === "Where can I see your projects?", "Preset reset existing writing");
        click("Test assistant"); await wait();
        assert(document.body.textContent!.includes("Test your draft assistant"), "Draft test failed to open");
        assert(!document.body.textContent!.includes("Research my X, GitHub"), "Draft test offered editing actions");
        assert(document.body.textContent!.includes("Where can I see your projects?"), "Draft test ignored starter questions");
        document.querySelector<HTMLButtonElement>('[aria-label="Close"]')!.click(); await wait();
        click("Advanced settings, skills and integrations"); await wait(600);
        assert(document.body.textContent!.includes("Agent Discovery"), "Advanced utilities are unreachable");
        click("Close advanced settings"); await wait();
        click("Preview"); await wait();
        assert(document.body.textContent!.includes("Preview your draft"), "Draft preview did not open");
        assert(document.documentElement.scrollWidth <= document.documentElement.clientWidth, "Preview horizontal overflow");
        click("Back to editing"); await wait();
        assert(document.documentElement.scrollWidth <= document.documentElement.clientWidth, "Assistant layout horizontal overflow");
        await report("PASS: assistant fields, non-destructive presets, private test entry, visitor starter questions, advanced utilities, preview and no horizontal overflow");
        return;
      }
      click("Recover draft"); await wait();
      assert(currentTitle.current === "Recovered page", "Recovery did not restore the page");
      const chain = new Map([[SOCIAL_INDEX_RECORD, "com.github"], ["description", initial.title]]);
      const readTarget = async (key: string) => chain.get(key) || "";
      const snapshot = await loadPublishedTextSnapshot(["description"], readTarget);
      await assertPublishedTextBaseline([
        { key: "description", value: currentTitle.current },
        { key: SOCIAL_INDEX_RECORD, value: "" },
      ], snapshot.baseline, readTarget);

      const firstId = state.current[0].id;
      const blockButton = document.querySelector<HTMLElement>('[aria-label="Edit Portfolio"]');
      if (!blockButton) throw new Error("Missing block editor button");
      blockButton.click();
      await wait();
      const input = [...document.querySelectorAll("input")].find(input => input.value === "Portfolio");
      if (!input) throw new Error("Missing controlled title input");
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "Updated portfolio");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await wait();
      assert(state.current[0].title === "Updated portfolio", "Field edits did not reach the draft");
      click("Done editing"); await wait();
      assert(![...document.querySelectorAll("button")].some(button => button.textContent?.trim() === "Save"), "Unexpected per-block Save");
      click("Undo"); await wait();
      assert(state.current[0].title === "Portfolio", "Undo failed");
      click("Redo"); await wait();
      assert(state.current[0].title === "Updated portfolio", "Redo failed");
      const handle = document.querySelector<HTMLButtonElement>('[aria-label="Move Updated portfolio"]');
      if (!handle) throw new Error("Missing keyboard drag handle");
      handle.focus();
      handle.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " ", bubbles: true }));
      await wait();
      document.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowDown", key: "ArrowDown", bubbles: true }));
      await wait();
      document.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " ", bubbles: true }));
      await wait(500);
      assert(state.current[1].id === firstId && state.current[1].title === "Updated portfolio", "Reorder lost identity or text");
      // Exercise the real mouse and touch sensors, then cancel a keyboard drag.
      const dragFirstToEnd = async (kind: "mouse" | "touch") => {
        const movingId = state.current[0].id;
        const handle = document.querySelector<HTMLElement>(`[data-block-id="${movingId}"] button`)!;
        const target = document.querySelector<HTMLElement>('[aria-label="Add content at end"]')!;
        const from = handle.getBoundingClientRect(); const to = target.getBoundingClientRect();
        const x = from.x + from.width / 2, y = from.y + from.height / 2;
        if (kind === "mouse") {
          handle.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0, buttons: 1, clientX: x, clientY: y }));
          document.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, buttons: 1, clientX: x, clientY: y + 12 })); await wait();
          document.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, buttons: 1, clientX: to.x + to.width / 2, clientY: to.y + to.height / 2 })); await wait();
          document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, button: 0 }));
        } else {
          const touch = (clientX: number, clientY: number) => new Touch({ identifier: 1, target: handle, clientX, clientY });
          handle.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [touch(x, y)], changedTouches: [touch(x, y)] })); await wait(300);
          handle.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, touches: [touch(to.x + to.width / 2, to.y + to.height / 2)], changedTouches: [touch(to.x + to.width / 2, to.y + to.height / 2)] })); await wait();
          handle.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [touch(to.x, to.y)] }));
        }
        await wait(400);
        assert(state.current[1].id === movingId, `${kind} drag did not preserve the moved block`);
      };
      await dragFirstToEnd("mouse"); await dragFirstToEnd("touch");
      const cancelHandle = document.querySelector<HTMLButtonElement>('[aria-label="Move Updated portfolio"]')!;
      cancelHandle.focus();
      cancelHandle.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " ", bubbles: true })); await wait();
      document.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape", bubbles: true })); await wait();
      assert(state.current[1].id === firstId, "Cancelled drag changed content");
      // Search, insert, delete, undo and redo a new PDF through the real picker/inspector.
      click("Add content"); await wait();
      const search = document.querySelector<HTMLInputElement>('[aria-label="Search content types"]');
      if (!search) throw new Error("Missing searchable picker");
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(search, "PDF");
      search.dispatchEvent(new Event("input", { bubbles: true })); await wait();
      click("PDF document"); await wait();
      assert(state.current.length === 3 && state.current[2].type === "pdf document", "Picker insertion failed");
      click("Delete content"); await wait();
      assert(state.current.length === 2, "Delete failed");
      click("Undo"); await wait(); assert(state.current.length === 3, "Delete undo failed");
      click("Redo"); await wait(); assert(state.current.length === 2, "Delete redo failed");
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
      assert(document.documentElement.scrollWidth <= document.documentElement.clientWidth, `Horizontal overflow: ${[...document.querySelectorAll("body *")].filter(element => element.getBoundingClientRect().right > document.documentElement.clientWidth + 1).slice(-8).map(element => `${element.tagName}.${element.className}`).join(", ")}`);
      if (!cancelled) {
        const result = "PASS: recovery and publish preflight, controlled edits, no block Save, undo, redo, keyboard/mouse/touch reorder and cancel, searchable insertion, delete/undo/redo, local persistence, export, no horizontal overflow";
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        setResult(result);
        await fetch("/api/__studio_qa_report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pass: true, result, view: "builder", width: document.documentElement.clientWidth, errorCount, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth }) });
      }
    };
    run().catch(error => { if (!cancelled) { setResult(`FAIL: ${error.message}`); void fetch("/api/__studio_qa_report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pass: false, result: error.message, view: assistantView ? "assistant" : "builder", width: document.documentElement.clientWidth, errorCount }) }); } });
    return () => { console.error = originalConsoleError; cancelled = true; window.removeEventListener("error", onError); window.removeEventListener("unhandledrejection", onError); };
  }, [ready, assistantView]);
  if (!ready) return null;
  const draft = { ...initial, title, links, aiConfig: config };
  return <Box maxW="1400px" mx="auto" p={[3, 6]} bg="var(--bt-bg)" minH="100vh">
    <Stack spacing={4}>
      <Heading size="md">Studio builder verification</Heading>
      <Text role="status" data-qa-results fontSize="13px">{result}</Text>
      {assistantView ? <><AssistantSetup draft={draft} restore={profile => { setTitle(profile.title); setLinks(profile.links); }} /><PreviewModal json={draft} onSave={() => { throw new Error("QA must never publish"); }} /></> : <>
      <StudioDraftControls scope="8453:studio-qa.base.eth:qa-owner" draft={draft} published={initial} restore={profile => { setTitle(profile.title); setLinks(profile.links); }} />
      <Button h="44px" onClick={() => setLinks(previous => applyBlockOperations(importBlocks(previous), [{ type: "move", id: previous[0].id! }]))}>Move first to end</Button>
      <ManageLinks json={draft} />
      </>}
    </Stack>
  </Box>;
}
