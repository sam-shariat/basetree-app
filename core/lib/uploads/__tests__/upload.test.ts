import test from "node:test";
import assert from "node:assert/strict";
import type { NextApiRequest, NextApiResponse } from "next";
import defaultHandler, { createUploadHandler } from "../../../../pages/api/upload.ts";
const handler = createUploadHandler({ authorize: async () => true });

const jwt = "test.header.signature";
const cid = "bafkreidvbhs33ighmljlvr7zbv2ywwzcmp5adtf4kqvlly67cy56bdtmve";
const pdf = Buffer.from("%PDF-1.4\n%%EOF\n");
const fileBody = {
  type: "file", fileName: "profile.pdf", mimeType: "application/pdf",
  data: `data:application/pdf;base64,${pdf.toString("base64")}`,
};

async function run(
  body: unknown,
  options: { token?: string; method?: string; fetcher?: typeof fetch } = {},
) {
  const originalFetch = globalThis.fetch;
  const originalJwt = process.env.PINATA_JWT;
  const originalPublicJwt = process.env.NEXT_PUBLIC_PINATA_JWT;
  const calls: { url: string; init?: RequestInit }[] = [];
  process.env.PINATA_JWT = options.token ?? jwt;
  process.env.NEXT_PUBLIC_PINATA_JWT = jwt;
  globalThis.fetch = async (input, init) => {
    calls.push({ url: String(input), init });
    return options.fetcher
      ? options.fetcher(input, init)
      : new Response(JSON.stringify({ data: { cid, network: "public" } }));
  };
  let status = 200;
  let result: any;
  const res = {
    status(code: number) { status = code; return this; },
    json(value: unknown) { result = value; return this; },
  } as unknown as NextApiResponse;
  try {
    await handler({ method: options.method ?? "POST", body } as NextApiRequest, res);
    return { status, result, calls };
  } finally {
    globalThis.fetch = originalFetch;
    if (originalJwt === undefined) delete process.env.PINATA_JWT;
    else process.env.PINATA_JWT = originalJwt;
    if (originalPublicJwt === undefined) delete process.env.NEXT_PUBLIC_PINATA_JWT;
    else process.env.NEXT_PUBLIC_PINATA_JWT = originalPublicJwt;
  }
}

test("PDF uploads use the v3 public Files API and preserve bytes, name, MIME and client response", async () => {
  const { status, result, calls } = await run(fileBody, { token: `  ${jwt}  ` });
  assert.equal(status, 200);
  assert.deepEqual(result, { uri: `ipfs://${cid}`, cid, gatewayUrl: `/api/ipfs/${cid}` });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://uploads.pinata.cloud/v3/files");
  assert.deepEqual(calls[0].init?.headers, { Authorization: `Bearer ${jwt}` });
  assert.equal(calls[0].init?.method, "POST");
  const form = calls[0].init?.body as FormData;
  assert.equal(form.get("network"), "public");
  assert.equal(form.get("name"), "profile.pdf");
  const file = form.get("file") as File;
  assert.equal(file.name, "profile.pdf");
  assert.equal(file.type, "application/pdf");
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), pdf);
});

test("JSON uploads preserve parsed objects and string values as public JSON files", async () => {
  for (const data of [{ links: [] }, '{"links":[]}', "plain string", null]) {
    const { status, calls } = await run({ type: "json", data });
    assert.equal(status, 200);
    const form = calls[0].init?.body as FormData;
    const file = form.get("file") as File;
    assert.equal(form.get("network"), "public");
    assert.equal(file.name, "basetree-data.json");
    assert.equal(file.type, "application/json");
    assert.deepEqual(JSON.parse(await file.text()), data === '{"links":[]}' ? { links: [] } : data);
  }
});

test("missing server JWT never falls back to a public credential; API keys and Bearer prefixes fail closed", async () => {
  for (const token of ["", "api-key-value", "Bearer test.header.signature", "test..signature"]) {
    const { status, result, calls } = await run(fileBody, { token });
    assert.equal(status, 503);
    assert.match(result.error, /JWT/);
    assert.equal(calls.length, 0);
    assert.ok(!JSON.stringify(result).includes(jwt));
  }
});

test("invalid requests and oversized files/JSON never contact Pinata", async () => {
  const cases: [unknown, number][] = [
    [{ type: "other" }, 400], [{ type: "json" }, 400],
    [{ type: "file" }, 400], [{ ...fileBody, data: "@@@" }, 400],
    [{ ...fileBody, data: "data:application/pdf;base64," }, 400],
    [{ ...fileBody, data: Buffer.alloc(5 * 1024 * 1024 + 1).toString("base64") }, 413],
    [{ type: "json", data: "a".repeat(5 * 1024 * 1024) }, 413],
  ];
  for (const [body, expected] of cases) {
    const { status, calls } = await run(body);
    assert.equal(status, expected);
    assert.equal(calls.length, 0);
  }
  const method = await run(fileBody, { method: "GET" });
  assert.equal(method.status, 405);
  assert.equal(method.calls.length, 0);
});

test("provider errors give actionable messages without exposing upstream details", async () => {
  for (const [code, message] of [[401, /rejected PINATA_JWT/], [403, /permissions/], [429, /limit/], [500, /failed/]] as const) {
    const { status, result } = await run(fileBody, {
      fetcher: async () => new Response(JSON.stringify({ error: jwt }), { status: code }),
    });
    assert.equal(status, 502);
    assert.match(result.error, message);
    assert.ok(!JSON.stringify(result).includes(jwt));
  }
});

test("malformed responses and network exceptions fail safely", async () => {
  for (const body of ["not-json", "null", "{}", '{"data":{"cid":"../unsafe"}}']) {
    const { status, result } = await run(fileBody, { fetcher: async () => new Response(body) });
    assert.equal(status, 502);
    assert.match(result.error, /invalid upload response/);
  }
  const { status, result } = await run(fileBody, {
    fetcher: async () => { throw new Error(`Sensitive network exception ${jwt}`); },
  });
  assert.equal(status, 502);
  assert.match(result.error, /Unable to reach Pinata/);
  assert.ok(!JSON.stringify(result).includes(jwt));
});


test("upload authorization rejects unsigned requests before reading the provider configuration", async () => {
  let code = 0;
  let body: any;
  const res = { status(value: number) { code = value; return this; }, json(value: unknown) { body = value; return this; } } as unknown as NextApiResponse;
  await defaultHandler({ method: "POST", body: fileBody } as NextApiRequest, res);
  assert.equal(code, 403);
  assert.match(body.error, /wallet/);
  await createUploadHandler({ authorize: async () => { throw new Error("Unavailable"); } })({ method: "POST", body: fileBody } as NextApiRequest, res);
  assert.equal(code, 503);
});
