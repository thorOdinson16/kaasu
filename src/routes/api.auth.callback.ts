import { createFileRoute } from "@tanstack/react-router";

// The link in the confirmation email lands here with a one-time code. We swap it for a session
// (Supabase sets the cookies) and send the person to the community picker, or to the login page with a
// note if the link was used up or expired.
export const Route = createFileRoute("/api/auth/callback")({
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
        const to = new URL(ok ? "/welcome?confirmed=1" : "/login?confirm=failed", url.origin);
        return new Response(null, { status: 302, headers: { Location: to.toString() } });
      },
    },
  },
});
