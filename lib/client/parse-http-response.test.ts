import { describe, expect, it } from "vitest";
import {
  DEFAULT_PASTED_SOURCE_URL,
  HttpResponseParseError,
  MAX_PASTED_BODY_BYTES,
  parseRawHttpResponse,
} from "./parse-http-response";

describe("raw HTTP response parser", () => {
  it("parses CRLF input and preserves repeated headers in order", () => {
    const parsed = parseRawHttpResponse(
      "HTTP/1.1 206 Partial Content\r\nSet-Cookie: first=1; HttpOnly\r\nset-cookie: second=2; Secure\r\nX-Test: yes\r\n\r\n<body>kept exactly</body>",
      "https://owner.example/path#fragment",
    );

    expect(parsed).toEqual({
      url: "https://owner.example/path",
      status: 206,
      headers: {
        "set-cookie": ["first=1; HttpOnly", "second=2; Secure"],
        "x-test": ["yes"],
      },
      body: "<body>kept exactly</body>",
    });
  });

  it("uses a safe reserved default URL and accepts LF-only headers without a body", () => {
    const parsed = parseRawHttpResponse("HTTP/2 204\nX-Empty:");
    expect(parsed.url).toBe(DEFAULT_PASTED_SOURCE_URL);
    expect(parsed.status).toBe(204);
    expect(parsed.headers).toEqual({ "x-empty": [""] });
    expect(parsed.body).toBe("");
  });

  it("retains prototype-shaped header names without changing object semantics", () => {
    const parsed = parseRawHttpResponse(
      "HTTP/1.1 200 OK\n__proto__: one\nconstructor: two\n\nbody",
    );
    expect(Object.keys(parsed.headers)).toEqual(["__proto__", "constructor"]);
    expect(parsed.headers["__proto__"]).toEqual(["one"]);
    expect(parsed.headers.constructor).toEqual(["two"]);
  });

  it.each([
    ["not a status line", "First line must be an HTTP status line"],
    ["HTTP/1.1 099 Nope", "First line must be an HTTP status line"],
    ["HTTP/1.1 200 OK\n folded", "Folded response header lines are not accepted"],
    ["HTTP/1.1 200 OK\nmissing-colon", "must contain a name followed by a colon"],
    ["HTTP/1.1 200 OK\nX-Bad: value\\u0007noise", "invalid header value"],
  ])("refuses malformed input: %s", (raw, message) => {
    expect(() => parseRawHttpResponse(raw)).toThrowError(
      expect.objectContaining({ message: expect.stringContaining(message) }),
    );
  });

  it("refuses unsafe source URLs and client-side byte/count overages", () => {
    expect(() => parseRawHttpResponse("HTTP/1.1 200 OK", "file:///tmp/response"))
      .toThrow(HttpResponseParseError);
    expect(() => parseRawHttpResponse("HTTP/1.1 200 OK", "https://user:pass@example.com"))
      .toThrow(/contain no credentials/);

    const tooMany = [
      "HTTP/1.1 200 OK",
      ...Array.from({ length: 101 }, (_, index) => `x-${index}: value`),
    ].join("\n");
    expect(() => parseRawHttpResponse(tooMany)).toThrow(/more than 100 header lines/);

    const oversizedBody = "a".repeat(MAX_PASTED_BODY_BYTES + 1);
    expect(() => parseRawHttpResponse(`HTTP/1.1 200 OK\n\n${oversizedBody}`))
      .toThrow(/1 MiB client-side budget/);
  });
});
