import { createFileRoute } from "@tanstack/react-router";

// Receives browser errors reported with sendBeacon (see src/lib/report-error.ts). They're logged
// as structured lines; point your log pipeline or an error tracker at them.
export const Route = createFileRoute("/api/client-error")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const { rateLimit } = await import("@/server/ratelimit.server");
        const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
        try {
          await rateLimit(`ip:${ip}`, "clienterror");
        } catch {
          return new Response(null, { status: 429 });
        }
        const text = await request.text();
        if (text.length > 8000) return new Response(null, { status: 413 });
        try {
          const e = JSON.parse(text) as Record<string, unknown>;
          const clip = (v: unknown, n: number) =>
            typeof v === "string" ? v.slice(0, n) : undefined;
          console.error(
            "[client-error]",
            JSON.stringify({
              message: clip(e["message"], 500),
              stack: clip(e["stack"], 3000),
              url: clip(e["url"], 300),
              source: clip(e["source"], 60),
              ua: request.headers.get("user-agent")?.slice(0, 200),
            }),
          );
        } catch {
          return new Response(null, { status: 400 });
        }
        return new Response(null, { status: 204 });
      },
    },
  },
});
