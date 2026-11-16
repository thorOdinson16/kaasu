import { useQuery } from "@tanstack/react-query";
import { ExternalLink, MessageSquarePlus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getNews } from "@/lib/news.functions";
import { useKaasu, type ComposerPrefill } from "@/lib/store";
import { timeAgo } from "@/lib/time";
import { useHydrated } from "@/lib/use-hydrated";

/** Real headlines from Yahoo Finance: attributed, linked out, and ready to discuss. */
export function LiveHeadlines({
  newsKey,
  title = "Live headlines",
  context = {},
  empty = "No recent headlines found.",
}: {
  newsKey: string;
  title?: string;
  /** companies / instruments / community to tag a discussion started from a headline */
  context?: ComposerPrefill;
  empty?: string;
}) {
  const { openComposer } = useKaasu();
  const hydrated = useHydrated();
  const query = useQuery({
    queryKey: ["news", newsKey],
    queryFn: () => getNews({ data: { key: newsKey } }),
    staleTime: 10 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const data = hydrated ? query.data : undefined;
  const isLoading = hydrated ? query.isLoading : true;

  return (
    <section className="panel overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5">
        <h2 className="font-display text-sm font-semibold">{title}</h2>
        <Badge
          variant="info"
          className="px-1.5 py-0 font-mono text-[10px] uppercase tracking-wider"
          title="Headlines from Yahoo Finance (unofficial source). Each links to the publisher."
        >
          Yahoo Finance
        </Badge>
      </div>
      {isLoading ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">Loading headlines…</p>
      ) : !data || data.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y">
          {data.map((h) => (
            <li key={h.id} className="flex items-start gap-3 px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <a
                  href={h.link}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="line-clamp-2 text-sm font-medium leading-snug hover:text-primary"
                >
                  {h.title} <ExternalLink className="inline size-3 align-baseline opacity-60" />
                </a>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  {h.publisher} · {timeAgo(h.publishedAt)}
                </div>
              </div>
              <Button
                size="xs"
                variant="soft"
                className="shrink-0"
                onClick={() =>
                  openComposer({
                    ...context,
                    flair: "News",
                    title: `Discussion: ${h.title}`,
                    link: h.link,
                  })
                }
              >
                <MessageSquarePlus /> Discuss
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
