import { createFileRoute } from "@tanstack/react-router";

// The link in the password-reset email lands here with a one-time code. We swap it for a session and
// send the person to the page where they choose a new password.
export const Route = createFileRoute("/api/auth/recovery")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const { authMode } = await import("@/server/auth.server");
        let ok = false;
        if (code && authMode() === "supabase") {
          const { exchangeCode } = await import("@/server/supabase-auth.server");
          ok = await exchangeCode(code);
        }
        const to = new URL(ok ? "/reset-password" : "/forgot-password?expired=1", url.origin);
        return new Response(null, { status: 302, headers: { Location: to.toString() } });
      },
    },
  },
});
