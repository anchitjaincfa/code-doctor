import { describe, expect, it } from "vitest";
import {
  AcquisitionFailure,
  authorizeCommittedTarget,
  capturePastedResponse,
  isPublicAddress,
  normalizeHeaders,
  normalizeTarget,
  selectPinnedAddress,
  toPassiveObservation,
} from "@/lib/acquisition";

const refusedTargets = [
  "",
  "not a url",
  "ftp://example.com",
  "file:///etc/passwd",
  "gopher://example.com",
  "https://user@example.com",
  "https://user:pass@example.com",
  "https://example.com:22",
  "http://example.com:3000",
  "https://localhost",
  "https://api.localhost",
  "https://local",
  "https://printer.local",
  "https://internal",
  "https://db.internal",
  "https://intranet",
  "https://corp.intranet",
  "https://home",
  "https://router.home",
  "https://lan",
  "https://nas.lan",
  "https://test",
  "https://site.test",
  "https://invalid",
  "https://site.invalid",
  "https://example",
  "https://site.example",
  "https://onion",
  "https://hidden.onion",
  "https://arpa",
  "https://in-addr.arpa",
  "https://singlelabel",
  "http://127.0.0.1",
  "http://127.0.0.2",
  "http://127.1.2.3",
  "http://0.0.0.0",
  "http://10.0.0.1",
  "http://100.64.0.1",
  "http://169.254.169.254",
  "http://172.16.0.1",
  "http://192.168.1.1",
  "http://192.0.2.1",
  "http://198.51.100.1",
  "http://203.0.113.1",
  "http://224.0.0.1",
  "http://255.255.255.255",
  "http://2130706433",
  "http://0x7f000001",
  "http://0177.0.0.1",
  "http://127.000.000.001",
  "http://[::]",
  "http://[::1]",
  "http://[::ffff:127.0.0.1]",
  "http://[fe80::1]",
  "http://[fc00::1]",
  "http://[fd00::1]",
  "http://[2001:db8::1]",
  "http://[ff02::1]",
  "http://[64:ff9b::1]",
  "javascript:alert(1)",
  "data:text/plain,hello",
  "mailto:test@example.com",
  "ws://example.com",
  "wss://example.com",
  "//example.com",
  "https://",
  "https://exa mple.com",
  "https://example.com:65535",
  "http://example.com:-1",
  "https://example.com/%zz",
] as const;

describe("target policy", () => {
  it("normalizes the exact committed range target", () => {
    const target = normalizeTarget("HTTPS://CODE-DOCTOR-RANGE.VERCEL.APP/path#fragment");
    expect(target.hostname).toBe("code-doctor-range.vercel.app");
    expect(target.url.toString()).toBe("https://code-doctor-range.vercel.app/path");
    expect(authorizeCommittedTarget(target).hostname).toBe(target.hostname);
  });

  it("refuses unlisted public hosts before acquisition", () => {
    expect(() => authorizeCommittedTarget(normalizeTarget("https://example.com/"))).toThrowError(
      expect.objectContaining({ code: "TARGET_NOT_AUTHORIZED", disposition: "REFUSED" }),
    );
  });

  it.each(refusedTargets)("refuses hostile or special target %s", (raw) => {
    expect(() => normalizeTarget(raw)).toThrow(AcquisitionFailure);
  });

  it("keeps a broad policy corpus", () => {
    expect(refusedTargets.length).toBeGreaterThanOrEqual(60);
  });
});

const nonPublicAddresses = [
  "0.0.0.0",
  "0.1.2.3",
  "10.0.0.1",
  "100.64.0.1",
  "100.127.255.255",
  "127.0.0.1",
  "169.254.1.1",
  "172.16.0.1",
  "172.31.255.255",
  "192.0.0.1",
  "192.0.2.1",
  "192.88.99.1",
  "192.168.1.1",
  "198.18.0.1",
  "198.19.255.255",
  "198.51.100.1",
  "203.0.113.1",
  "224.0.0.1",
  "240.0.0.1",
  "255.255.255.255",
  "::",
  "::1",
  "::ffff:127.0.0.1",
  "fe80::1",
  "fc00::1",
  "fd00::1",
  "ff02::1",
  "2001:db8::1",
  "3fff::1",
  "3fff:0fff:ffff::1",
  "64:ff9b::1",
] as const;

describe("resolved address policy", () => {
  it.each(nonPublicAddresses)("rejects non-public address %s", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each(["1.1.1.1", "8.8.8.8", "93.184.216.34", "2606:4700:4700::1111", "3fff:1000::1"])(
    "accepts global address %s",
    (address) => expect(isPublicAddress(address)).toBe(true),
  );

  it("refuses a mixed public/private DNS answer instead of selecting the public answer", () => {
    expect(() =>
      selectPinnedAddress([
        { address: "93.184.216.34", family: 4 },
        { address: "127.0.0.1", family: 4 },
      ]),
    ).toThrowError(expect.objectContaining({ code: "ADDRESS_NOT_PUBLIC" }));
  });

  it.each([
    { address: "93.184.216.34", family: 6 as const },
    { address: "2606:4700:4700::1111", family: 4 as const },
    { address: "not-an-address", family: 4 as const },
  ])("refuses an invalid or family-mismatched resolver answer %#", (entry) => {
    expect(() => selectPinnedAddress([entry])).toThrowError(
      expect.objectContaining({ code: "ADDRESS_NOT_PUBLIC", disposition: "REFUSED" }),
    );
  });
});

describe("pasted response capture", () => {
  it("normalizes headers and returns scope without echoing response content", () => {
    const capture = capturePastedResponse(
      {
        url: "https://example.com/path#private",
        status: 200,
        headers: { " Content-Type ": " text/html ", "X-Test": ["one", "two"] },
        body: "<p>secret-shaped customer text</p>",
      },
      new Date("2026-08-03T01:02:03.000Z"),
    );
    const observation = toPassiveObservation(capture);
    expect(Object.entries(capture.headers)).toEqual([
      ["content-type", ["text/html"]],
      ["x-test", ["one", "two"]],
    ]);
    expect(Object.getPrototypeOf(capture.headers)).toBeNull();
    expect(Object.isFrozen(capture.headers)).toBe(true);
    expect(observation.scope.headerNames).toEqual(["content-type", "x-test"]);
    expect(JSON.stringify(observation)).not.toContain("customer text");
    expect(observation.provenance).toBe("pasted-response");
  });

  it("handles prototype-shaped header names without creating a prototype", () => {
    const input = Object.fromEntries([["__proto__", "one"], ["constructor", "two"]]);
    const headers = normalizeHeaders(input);
    expect(Object.getPrototypeOf(headers)).toBeNull();
    expect(Object.entries(headers)).toEqual([["__proto__", ["one"]], ["constructor", ["two"]]]);
  });

  it("rejects header injection", () => {
    expect(() => normalizeHeaders({ location: "ok\r\nset-cookie: injected=true" })).toThrowError(
      expect.objectContaining({ code: "INVALID_INPUT" }),
    );
  });
});
