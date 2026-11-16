/*
 * HTTP security headers. Pure so it can be tested; src/server.ts applies them to every response.
 *
 * The CSP still allows inline scripts and styles because the framework streams inline hydration
 * data; everything else (frames, objects, remote scripts, form targets) is locked down. The CSP
 * is only sent in production, where Vite's dev-server HMR doesn't need to be accommodated.
 */

export interface SecurityContext {
  /** the request reached us over HTTPS (directly or through a proxy) */
  https: boolean;
  production: boolean;
}

export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

export function securityHeaders({ https, production }: SecurityContext): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "Cross-Origin-Opener-Policy": "same-origin",
  };
  if (production)
    headers["Content-Security-Policy"] = https ? `${CSP}; upgrade-insecure-requests` : CSP;
  if (https) headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
  return headers;
}

/** Whether the request came in over HTTPS, honouring a reverse proxy's forwarded protocol. */
export function isHttps(url: string, forwardedProto?: string | null): boolean {
  return forwardedProto
    ? forwardedProto.split(",")[0]?.trim() === "https"
    : url.startsWith("https:");
}

/** Copies a response with the security headers added (existing headers win). */
export function withSecurityHeaders(
  request: Request,
  response: Response,
  production = process.env["NODE_ENV"] === "production",
): Response {
  const https = isHttps(request.url, request.headers.get("x-forwarded-proto"));
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(securityHeaders({ https, production }))) {
    if (!headers.has(k)) headers.set(k, v);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Crawlers and link-preview fetchers. They get a read-only view without a database session, so
 * indexing the site doesn't create an anonymous account per visit. ("Headless" is deliberately
 * not matched: automated test browsers should behave like real visitors.)
 */
const BOT_RE =
  /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|lighthouse|pingdom|uptimerobot|curl|wget/i;
export const isBot = (userAgent: string | null | undefined): boolean =>
  !!userAgent && BOT_RE.test(userAgent);
