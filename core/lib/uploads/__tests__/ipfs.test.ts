import test from "node:test";
import assert from "node:assert/strict";
import handler from "../../../../pages/api/ipfs/[...cid].ts";
import type { NextApiRequest, NextApiResponse } from "next";

async function request(mime: string, method = "GET", cid = "TestCid/file", body = "content") {
  const previous = globalThis.fetch;
  let calls = 0, status = 200, result: any;
  const headers: Record<string, string> = {};
  globalThis.fetch = async (_, options) => {
    calls++;
    assert.equal(options?.redirect, "error");
    assert.equal(options?.method, method);
    return new Response(method === "HEAD" ? null : body, { headers: { "content-type": mime } });
  };
  const response = {
    status(code: number) { status = code; return this; },
    setHeader(key: string, value: string) { headers[key] = value; },
    json(value: any) { result = value; return this; },
    send(value: any) { result = value; return this; },
  } as unknown as NextApiResponse;
  try { await handler({ method, query: { cid: cid.split("/") } } as unknown as NextApiRequest, response); }
  finally { globalThis.fetch = previous; }
  return { calls, status, result, headers };
}

test("IPFS proxy keeps PDF bytes and blocks uploaded active content from executing on the app origin", async () => {
  const pdf = await request("application/pdf", "GET", "TestCid/file.pdf", "%PDF-1.4");
  assert.equal(pdf.status, 200);
  assert.equal(pdf.result.toString(), "%PDF-1.4");
  assert.equal(pdf.headers["X-Content-Type-Options"], "nosniff");
  for (const mime of ["text/html", "application/javascript", "application/xhtml+xml", "image/svg+xml"]) {
    const result = await request(mime);
    assert.match(result.headers["Content-Security-Policy"], /sandbox/);
    if (mime !== "image/svg+xml") assert.equal(result.headers["Content-Disposition"], "attachment");
  }
});

test("IPFS proxy rejects unsafe paths before fetch and supports bounded HEAD requests", async () => {
  for (const path of ["cid/../../secret", "cid/%2f..", "cid?query", "cid//file"]) {
    const result = await request("application/json", "GET", path);
    assert.equal(result.status, 400);
    assert.equal(result.calls, 0);
  }
  const result = await request("application/pdf", "HEAD");
  assert.equal(result.status, 200);
  assert.equal(result.result.length, 0);
});
