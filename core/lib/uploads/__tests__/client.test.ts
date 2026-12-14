import test from "node:test";
import assert from "node:assert/strict";
import { uploadForScope } from "../client.ts";

test("switching wallet/page while signing prevents the upload request", async () => {
  let scope = "first";
  let requests = 0;
  await assert.rejects(() => uploadForScope({ type: "file" }, {
    scope, currentScope: () => scope,
    authorize: async () => { scope = "second"; return {}; },
    request: async () => { requests++; return new Response(); },
  }), /wallet or page changed/);
  assert.equal(requests, 0);
});

test("a late upload cannot attach to a switched scope, and retry uses a fresh authorization", async () => {
  let scope = "first", signatures = 0, requests = 0;
  const upload = { type: "file", data: "dGVzdA==", fileName: "file.pdf" };
  const dependencies = () => ({
    scope, currentScope: () => scope,
    authorize: async () => { signatures++; return { proof: { nonce: `fresh-${signatures}` } }; },
    request: async (_: RequestInfo | URL, init?: RequestInit) => {
      requests++;
      assert.equal(JSON.parse(String(init?.body)).proof.nonce, `fresh-${signatures}`);
      if (requests === 1) scope = "second";
      return new Response(JSON.stringify({ uri: "ipfs://TestUploadCid" }));
    },
  });
  await assert.rejects(() => uploadForScope(upload, dependencies()), /wallet or page changed/);
  assert.equal(await uploadForScope(upload, dependencies()), "ipfs://TestUploadCid");
  assert.equal(signatures, 2);
});

test("failed or malformed uploads stay errors instead of claiming success", async () => {
  const deps = { scope: "first", currentScope: () => "first", authorize: async () => ({}) };
  await assert.rejects(() => uploadForScope({}, { ...deps, request: async () => new Response(JSON.stringify({ error: "Please sign again" }), { status: 403 }) }), /Please sign again/);
  await assert.rejects(() => uploadForScope({}, { ...deps, request: async () => new Response(JSON.stringify({ uri: "https://unexpected.example" })) }), /Upload failed/);
});
