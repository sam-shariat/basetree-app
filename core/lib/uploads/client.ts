export interface UploadTransportDeps {
  scope: string;
  currentScope: () => string;
  authorize: (upload: Record<string, unknown>) => Promise<Record<string, unknown>>;
  request?: typeof fetch;
}

/** A completed upload may only be attached to the wallet/page that requested it. */
export async function uploadForScope(upload: Record<string, unknown>, deps: UploadTransportDeps): Promise<string> {
  const checkScope = () => {
    if (deps.currentScope() !== deps.scope) throw new Error("Your wallet or page changed. Please upload again.");
  };
  checkScope();
  const authorization = await deps.authorize(upload);
  checkScope();
  const response = await (deps.request || fetch)("/api/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...upload, ...authorization }),
  });
  const body = await response.json().catch(() => ({}));
  checkScope();
  if (!response.ok || typeof body.uri !== "string" || !/^ipfs:\/\/[a-zA-Z0-9]+$/.test(body.uri)) {
    throw new Error(body.error || `Upload failed (${response.status}). Please try again.`);
  }
  return body.uri;
}
