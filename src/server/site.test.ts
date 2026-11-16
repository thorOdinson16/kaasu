// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";

import { isBot } from "./security";
import { DISALLOWED, robotsTxt, siteUrl, sitemapXml } from "./site";

describe("siteUrl", () => {
  afterEach(() => {
    delete process.env["SITE_URL"];
  });

  it("uses SITE_URL when set, without a trailing slash", () => {
    process.env["SITE_URL"] = "https://kaasu.example/";
    expect(siteUrl(new Request("http://localhost:3000/x"))).toBe("https://kaasu.example");
  });

  it("falls back to the request, honouring proxy headers", () => {
    expect(siteUrl(new Request("http://localhost:3000/x"))).toBe("http://localhost:3000");
    const proxied = new Request("http://internal:3000/x", {
      headers: { "x-forwarded-proto": "https", "x-forwarded-host": "kaasu.example" },
    });
    expect(siteUrl(proxied)).toBe("https://kaasu.example");
  });
});

describe("robots.txt and sitemap.xml", () => {
  it("hides private and machine pages and links the sitemap", () => {
    const txt = robotsTxt("https://kaasu.example");
    for (const p of DISALLOWED) expect(txt).toContain(`Disallow: ${p}`);
    expect(txt).toContain("Allow: /");
    expect(txt).toContain("Sitemap: https://kaasu.example/sitemap.xml");
    expect(DISALLOWED).toContain("/moderation");
    expect(DISALLOWED).toContain("/settings");
  });

  it("lists absolute URLs with last-modified dates and escapes special characters", () => {
    const xml = sitemapXml("https://kaasu.example", [
      { path: "/" },
      { path: "/discussion/p1", lastmod: Date.UTC(2026, 10, 14) },
      { path: "/search?a=1&b=<2>" },
    ]);
    expect(xml).toContain("<loc>https://kaasu.example/</loc>");
    expect(xml).toContain("<lastmod>2026-11-14T00:00:00.000Z</lastmod>");
    expect(xml).toContain("a=1&amp;b=&lt;2&gt;");
    expect(xml.startsWith('<?xml version="1.0"')).toBe(true);
  });
});

describe("bot detection", () => {
  it("recognises crawlers and link previewers but not real or automated-test browsers", () => {
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(
      true,
    );
    expect(isBot("facebookexternalhit/1.1")).toBe(true);
    expect(isBot("Mozilla/5.0 (compatible; bingbot/2.0)")).toBe(true);
    expect(isBot("Slackbot-LinkExpanding 1.0")).toBe(true);
    expect(isBot("curl/8.4.0")).toBe(true);
    expect(
      isBot(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36 Edg/120",
      ),
    ).toBe(false);
    expect(isBot("Mozilla/5.0 HeadlessChrome/120 Safari/537.36")).toBe(false);
    expect(isBot(undefined)).toBe(false);
    expect(isBot(null)).toBe(false);
  });
});
