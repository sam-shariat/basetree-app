import test from "node:test";
import assert from "node:assert/strict";
import {
  extractLiteralPdfText,
  extractOptInPdfKnowledge,
  normalizePdfSourceUrl,
} from "../pdfKnowledge.ts";
import { createMemoryCacheStore } from "../../cache/upstash.ts";

test("normalizePdfSourceUrl resolves valid IPFS & safe HTTPS paths and rejects traversal", () => {
  assert.equal(
    normalizePdfSourceUrl("ipfs://bafkreierfhrvsk6xit3tctbb3tkavqcsilsomvffh4auow7kxq2bc3qvwu"),
    "https://gateway.pinata.cloud/ipfs/bafkreierfhrvsk6xit3tctbb3tkavqcsilsomvffh4auow7kxq2bc3qvwu"
  );
  assert.equal(
    normalizePdfSourceUrl("/api/ipfs/bafkreierfhrvsk6xit3tctbb3tkavqcsilsomvffh4auow7kxq2bc3qvwu"),
    "https://gateway.pinata.cloud/ipfs/bafkreierfhrvsk6xit3tctbb3tkavqcsilsomvffh4auow7kxq2bc3qvwu"
  );
  assert.equal(normalizePdfSourceUrl("ipfs://cid/../../secret"), null);
  assert.equal(normalizePdfSourceUrl("http://127.0.0.1/doc.pdf"), null);
});

test("extractOptInPdfKnowledge extracts literal PDF text once and serves repeat reads from CID cache", async () => {
  const cache = createMemoryCacheStore();
  const samplePdf = new TextEncoder().encode(
    "%PDF-1.4\n1 0 obj <<>> stream\nBT (Senior Base Engineer Resume and Portfolio Summary) Tj ET\nendstream\n%%EOF"
  );
  assert.match(extractLiteralPdfText(samplePdf), /Senior Base Engineer Resume/);

  let fetches = 0;
  const first = await extractOptInPdfKnowledge("ipfs://QmSampleResumeCid12345", {
    cache,
    apiKey: "",
    fetcher: (async () => {
      fetches++;
      return new Response(samplePdf, { status: 200 });
    }) as typeof fetch,
  });

  assert.equal(first.status, "ready");
  assert.match(first.text, /Senior Base Engineer Resume/);
  assert.equal(fetches, 1);

  const second = await extractOptInPdfKnowledge("ipfs://QmSampleResumeCid12345", {
    cache,
    apiKey: "",
    fetcher: (async () => {
      throw new Error("Should hit cache");
    }) as typeof fetch,
  });
  assert.equal(second.status, "ready");
  assert.equal(fetches, 1);
});

test("extractOptInPdfKnowledge fails closed on empty/scanned PDFs without inventing text", async () => {
  const cache = createMemoryCacheStore();
  const res = await extractOptInPdfKnowledge("ipfs://QmScannedImageOnlyCid", {
    cache,
    apiKey: "",
    fetcher: (async () => new Response(new Uint8Array([0x25, 0x50, 0x44, 0x46]), { status: 200 })) as typeof fetch,
  });
  assert.equal(res.status, "pdf_scanned_or_unreadable");
  assert.equal(res.text, "");
});
