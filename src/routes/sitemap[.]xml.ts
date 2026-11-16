import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const { siteUrl, sitemapXml } = await import("@/server/site");
        const { query } = await import("@/server/db.server");
        const { communities } = await import("@/data/communities");
        const { companies } = await import("@/data/companies");
        const { instruments } = await import("@/data/instruments");
        const { news } = await import("@/data/news");

        const posts = await query<{ id: string; created_at: Date; edited_at: Date | null }>(
          `select id, created_at, edited_at from posts where removed_at is null
            order by created_at desc limit 1000`,
        );
        const statics = [
          "/",
          "/discover",
          "/markets",
          "/communities",
          "/news",
          "/research",
          "/both-sides",
          "/pricing",
          "/about",
          "/guidelines",
          "/terms",
          "/privacy",
        ];
        const xml = sitemapXml(siteUrl(request), [
          ...statics.map((path) => ({ path })),
          ...communities.map((c) => ({ path: `/community/${c.slug}` })),
          ...companies.map((c) => ({ path: `/stock/${c.symbol}` })),
          ...instruments.map((i) => ({ path: `/markets/${i.id}` })),
          ...news.map((n) => ({ path: `/news/${n.id}`, lastmod: n.createdAt })),
          ...posts.rows.map((p) => ({
            path: `/discussion/${p.id}`,
            lastmod: (p.edited_at ?? p.created_at).getTime(),
          })),
        ]);
        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=900",
          },
        });
      },
    },
  },
});
