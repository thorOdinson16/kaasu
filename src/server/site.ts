/** The public base URL: SITE_URL if configured (recommended in production), else the request's. */
export function siteUrl(request: Request): string {
  const configured = process.env["SITE_URL"]?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const url = new URL(request.url);
  const proto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ??
    url.protocol.replace(":", "");
  const host = request.headers.get("x-forwarded-host") ?? url.host;
  return `${proto}://${host}`;
}

const xmlEscape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface SitemapEntry {
  path: string;
  /** epoch ms of the last change, if known */
  lastmod?: number;
}

export function sitemapXml(base: string, entries: SitemapEntry[]): string {
  const urls = entries
    .map((e) => {
      const lastmod = e.lastmod ? `<lastmod>${new Date(e.lastmod).toISOString()}</lastmod>` : "";
      return `  <url><loc>${xmlEscape(base + e.path)}</loc>${lastmod}</url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** Pages that should never be indexed: private, account or machine endpoints. */
export const DISALLOWED = [
  "/api/",
  "/moderation",
  "/settings",
  "/login",
  "/signup",
  "/saved",
  "/activity",
];

export function robotsTxt(base: string): string {
  return [
    "User-agent: *",
    "Allow: /",
    ...DISALLOWED.map((p) => `Disallow: ${p}`),
    "",
    `Sitemap: ${base}/sitemap.xml`,
    "",
  ].join("\n");
}
