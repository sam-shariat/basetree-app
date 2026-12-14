import test from "node:test";
import assert from "node:assert/strict";
import { isPublicIp, resolveSafePublicUrl } from "../safePublicFetch.ts";

test("external reads reject private, reserved, mapped and multicast addresses", () => {
  for (const address of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "203.0.113.1", "::1", "::ffff:127.0.0.1", "fc00::1", "fe80::1", "2001:db8::1"]) assert.equal(isPublicIp(address), false, address);
  for (const address of ["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"]) assert.equal(isPublicIp(address), true, address);
});
test("DNS validation fails closed when any answer is private and pins only validated answers", async () => {
  await assert.rejects(() => resolveSafePublicUrl("https://public.example/path", async () => [{ address: "127.0.0.1", family: 4 }]), /blocked/);
  await assert.rejects(() => resolveSafePublicUrl("https://public.example/path", async () => [{ address: "8.8.8.8", family: 4 }, { address: "10.0.0.1", family: 4 }]), /blocked/);
  await assert.rejects(() => resolveSafePublicUrl("http://public.example/path", async () => [{ address: "8.8.8.8", family: 4 }]));
  await assert.rejects(() => resolveSafePublicUrl("https://secret:password@public.example", async () => [{ address: "8.8.8.8", family: 4 }]));
  const validated = await resolveSafePublicUrl("https://public.example/Case", async () => [{ address: "8.8.8.8", family: 4 }]);
  assert.equal(validated.url.pathname, "/Case");
  assert.deepEqual(validated.addresses, [{ address: "8.8.8.8", family: 4 }]);
});
