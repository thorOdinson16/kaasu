import { createFileRoute } from "@tanstack/react-router";

// Public profile pictures. Served from the database with a short cache; 404 when none is set.
export const Route = createFileRoute("/api/avatar/$username")({
  server: {
    handlers: {
      GET: async ({ params }: { params: { username: string } }) => {
        const { getAvatar } = await import("@/server/social.server");
        const avatar = await getAvatar(params.username);
        if (!avatar) {
          return new Response("Not found", {
            status: 404,
            headers: { "Cache-Control": "public, max-age=60" },
          });
        }
        return new Response(new Uint8Array(avatar.data), {
          headers: {
            "Content-Type": avatar.type,
            "Cache-Control": "public, max-age=300",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
