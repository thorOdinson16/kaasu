// @vitest-environment node
import { describe, expect, it } from "vitest";

import { CSP, isHttps, securityHeaders, withSecurityHeaders } from "./security";

describe("security headers", () => {
  it("always sets the basics", () => {
    const h = securityHeaders({ https: false, production: false });
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["Referrer-Policy"]).toBeTruthy();
    expect(h["Permissions-Policy"]).toContain("camera=()");
  });

  it("sends the CSP only in production and HSTS only over https", () => {
    expect(
      securityHeaders({ https: false, production: false })["Content-Security-Policy"],
    ).toBeUndefined();
    expect(
      securityHeaders({ https: false, production: false })["Strict-Transport-Security"],
    ).toBeUndefined();
    const prodHttp = securityHeaders({ https: false, production: true });
    expect(prodHttp["Content-Security-Policy"]).toBe(CSP);
    expect(prodHttp["Strict-Transport-Security"]).toBeUndefined();
    const prodHttps = securityHeaders({ https: true, production: true });
    expect(prodHttps["Content-Security-Policy"]).toContain("upgrade-insecure-requests");
    expect(prodHttps["Strict-Transport-Security"]).toContain("max-age=31536000");
  });

  it("locks down framing, objects and remote scripts", () => {
    expect(CSP).toContain("frame-ancestors 'none'");
    expect(CSP).toContain("object-src 'none'");
    expect(CSP).toContain("base-uri 'self'");
    expect(CSP).not.toMatch(/script-src[^;]*https:/);
  });

  it("detects https directly and through a proxy", () => {
    expect(isHttps("https://kaasu.example/")).toBe(true);
    expect(isHttps("http://localhost:3000/")).toBe(false);
    expect(isHttps("http://internal/", "https")).toBe(true);
    expect(isHttps("https://internal/", "http")).toBe(false);
  });

  it("adds headers to a response without overriding ones already set", async () => {
    const res = withSecurityHeaders(
      new Request("https://kaasu.example/"),
      new Response("hello", { status: 201, headers: { "X-Frame-Options": "SAMEORIGIN" } }),
      true,
    );
    expect(res.status).toBe(201);
    expect(await res.text()).toBe("hello");
    expect(res.headers.get("X-Frame-Options")).toBe("SAMEORIGIN");
    expect(res.headers.get("Content-Security-Policy")).toBeTruthy();
    expect(res.headers.get("Strict-Transport-Security")).toBeTruthy();
  });
});
