// Development-only regression coverage for every registered legacy editor.
import { useEffect, useRef, useState } from "react";
import { Box, Heading, Stack, Text } from "@chakra-ui/react";
import { useAtom } from "jotai";
import { linksAtom } from "core/atoms";
import { BLOCK_TYPES } from "core/lib/blocks/model";
import { createBlock } from "core/lib/blocks/builder";
import ManageLinks from "components/manage/ManageLinks";
import ManageStylesBox from "components/manage/ManageStylesBox";
import StudioDraftControls from "components/studio/StudioDraftControls";

const initial = { name: "legacy-qa.base.eth", title: "Your page", links: [createBlock("heading")] };
export default function LegacyUiHarness() {
  const [links, setLinks] = useAtom(linksAtom);
  const current = useRef(links); current.current = links;
  const [ready, setReady] = useState(false);
  const [result, setResult] = useState("QA running");
  useEffect(() => { setLinks(initial.links); setReady(true); }, [setLinks]);
  useEffect(() => {
    if (!ready) return;
    let cancelled = false, errorCount = 0;
    const original = console.error;
    console.error = (...args) => { errorCount++; original(...args); };
    const wait = (ms = 300) => new Promise(resolve => setTimeout(resolve, ms));
    const assert = (condition: boolean, message: string) => { if (!condition) throw new Error(message); };
    const click = (text: string) => {
      const target = [...document.querySelectorAll("button")].find(button => button.textContent?.trim() === text);
      assert(!!target, `Missing legacy control: ${text}`); target!.click();
    };
    const report = async (pass: boolean, result: string) => {
      if (cancelled) return;
      setResult(result);
      await fetch("/api/__studio_qa_report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pass, result, view: "legacy", width: document.documentElement.clientWidth, errorCount, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth }) });
    };
    const run = async () => {
      await wait(1000);
      for (const type of BLOCK_TYPES) {
        const block = createBlock(type);
        setLinks([block]); await wait();
        document.querySelector<HTMLElement>(`[aria-label="Edit ${block.title}"]`)!.click(); await wait();
        const title = document.querySelector<HTMLInputElement>('[aria-label="Content title"]');
        assert(!!title, `Unreachable editor: ${type}`);
        assert(getComputedStyle(title!).borderRadius === "9px", `Legacy field theme differs: ${type}`);
        assert(Math.round(title!.getBoundingClientRect().height) >= 44, `Small field target: ${type} (${title!.getBoundingClientRect().height}px)`);
        assert(document.documentElement.scrollWidth <= document.documentElement.clientWidth, `Editor overflows: ${type}`);
        if (type === "heading") {
          const slider = document.querySelector<HTMLElement>('[role="slider"][aria-label="Space"]')!;
          assert(!!slider, "Missing heading spacing slider");
          slider.focus(); slider.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); await wait();
          assert(Number(current.current[0].styles?.gap) > 0, "Legacy slider did not edit draft");
          click("Done editing"); await wait(); click("Undo"); await wait();
          document.querySelector<HTMLElement>(`[aria-label="Edit ${block.title}"]`)!.click(); await wait();
          assert(document.querySelector('[role="slider"][aria-label="Space"]')!.getAttribute("aria-valuenow") === "0", "Legacy slider ignored Undo");
        }
        if (type === "simple link") {
          click("Select Icon"); await wait();
          const search = document.querySelector<HTMLInputElement>('[aria-label="Search all icons"]')!;
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(search, "Github");
          search.dispatchEvent(new Event("input", { bubbles: true })); await wait();
          const icon = document.querySelector<HTMLButtonElement>('[aria-label="RiGithubLine"], [aria-label="RiGithubFill"]');
          assert(!!icon, "Legacy icon search failed"); icon!.click(); await wait();
          assert(String(current.current[0].styles?.icon).includes("Github"), "Icon choice was not applied");
        }
        click("Done editing"); await wait();
      }
      setLinks(initial.links); await wait();
      assert(errorCount === 0, `${errorCount} console errors in legacy editors`);
      await report(true, `PASS: all ${BLOCK_TYPES.length} legacy editors, unified fields, 44px targets, slider Undo, icon search/selection, no overflow or console errors`);
    };
    run().catch(error => report(false, `FAIL: ${error.message}`));
    return () => { cancelled = true; console.error = original; };
  }, [ready, setLinks]);
  if (!ready) return null;
  return <Box maxW="1100px" mx="auto" p={[3, 6]}><Stack spacing={5}>
    <Heading size="md">Legacy editor and theme verification</Heading><Text data-qa-results role="status" fontSize="13px">{result}</Text>
    <StudioDraftControls scope="8453:legacy-qa.base.eth:qa" draft={{ ...initial, links }} published={initial} restore={profile => setLinks(profile.links)} />
    <ManageLinks json={initial} /><ManageStylesBox />
  </Stack></Box>;
}
