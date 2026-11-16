import { Link } from "@tanstack/react-router";
import { MessageSquarePlus, MessagesSquare } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { instrumentById } from "@/data/instruments";
import type { NewsItem } from "@/lib/types";
import { useKaasu } from "@/lib/store";
import { formatDate } from "@/lib/time";

import { DemoBadge } from "./DemoBadge";
import { TagLink } from "./TagLink";

export function discussStory(n: NewsItem) {
  return {
    flair: "News" as const,
    newsId: n.id,
    title: `Discussion: ${n.headline}`,
    community: n.communities[0],
    companies: n.companies,
    instruments: n.instruments,
  };
}

export function NewsCard({ item }: { item: NewsItem }) {
  const { openComposer, posts } = useKaasu();
  const discussions = posts.filter((p) => p.newsId === item.id).length;
  return (
    <article className="panel p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Badge variant="flair" className="px-1.5 py-0 text-[11px]">
          {item.category}
        </Badge>
        <span>{item.publisher}</span>·<time>{formatDate(item.createdAt)}</time>·
        <span>{item.market}</span>
        <DemoBadge label="Illustrative" className="ml-auto" />
      </div>
      <h2 className="mt-2 font-display text-[17px] font-semibold leading-snug">
        <Link to="/news/$id" params={{ id: item.id }} className="hover:text-primary">
          {item.headline}
        </Link>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.summary}</p>
      {(item.companies.length > 0 || item.instruments.length > 0) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {item.companies.map((c) => (
            <TagLink key={c} tag={c} />
          ))}
          {item.instruments.map((i) => (
            <TagLink key={i} tag={instrumentById(i)?.tag ?? i} />
          ))}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="xs" variant="soft" asChild>
          <Link to="/news/$id" params={{ id: item.id }}>
            Read more
          </Link>
        </Button>
        <Button size="xs" onClick={() => openComposer(discussStory(item))}>
          <MessageSquarePlus /> Discuss this story
        </Button>
        <Link
          to="/news/$id"
          params={{ id: item.id }}
          hash="discussions"
          className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <MessagesSquare className="size-3.5" /> {discussions}{" "}
          {discussions === 1 ? "discussion" : "discussions"}
        </Link>
      </div>
    </article>
  );
}
