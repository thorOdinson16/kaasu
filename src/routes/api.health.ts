import { createFileRoute } from "@tanstack/react-router";

// Liveness/readiness for hosting platforms and uptime monitors. Never cached, no session needed.
export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const started = Date.now();
        let db = "ok";
        try {
          const { query } = await import("@/server/db.server");
          await query("select 1");
        } catch {
          db = "down";
        }
        const { getProvider } = await import("@/server/market");
        const body = {
          status: db === "ok" ? "ok" : "degraded",
          db,
          marketData: getProvider().name,
          latencyMs: Date.now() - started,
          time: new Date().toISOString(),
        };
        return new Response(JSON.stringify(body), {
          status: db === "ok" ? 200 : 503,
          headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
        });
      },
    },
  },
});
