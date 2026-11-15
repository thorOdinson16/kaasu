import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, MessageSquarePlus } from "lucide-react";

import { AppLayout } from "@/components/kaasu/AppLayout";
import { DemoBadge } from "@/components/kaasu/DemoBadge";
import { DiscussionFeed } from "@/components/kaasu/DiscussionFeed";
import { CommunityIcon } from "@/components/kaasu/Identity";
import { discussStory } from "@/components/kaasu/NewsCard";
import { NotFoundPanel } from "@/components/kaasu/Page";
import { InstrumentSummaryCard, StockSummaryCard } from "@/components/kaasu/StockSummaryCard";
import { TagLink } from "@/components/kaasu/TagLink";
import { JoinButton } from "@/components/kaasu/Widgets";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { communityBySlug } from "@/data/communities";
import { newsById } from "@/data/news";
import { useKaasu } from "@/lib/store";
import { formatDate } from "@/lib/time";

export const Route = createFileRoute("/news/$id")({
  head: () => ({ meta: [{ title: "News — Kaasu" }] }),
  component: Story,
});

function Story() {
  const { id } = Route.useParams();
  const n = newsById(id);
  const { posts, openComposer } = useKaasu();
  if (!n) return <NotFoundPanel what="Story" />;

  const discussions = posts.filter((p) => p.newsId === n.id);
  const related = n.communities.map(communityBySlug).filter((c) => !!c);

  const rail = (
    <>
      {n.companies.map((s) => (
        <StockSummaryCard key={s} symbol={s} />
      ))}
      {n.instruments.map((i) => (
        <InstrumentSummaryCard key={i} id={i} />
      ))}
      {related.length > 0 && (
        <section className="panel p-4">
          <h2 className="font-display text-sm font-semibold">Related communities</h2>
          <ul className="mt-3 space-y-2">
            {related.map((c) => (
              <li key={c.slug} className="flex items-center gap-2">
                <CommunityIcon slug={c.slug} className="size-7" />
                <Link
                  to="/community/$slug"
                  params={{ slug: c.slug }}
                  className="min-w-0 flex-1 truncate text-sm font-medium hover:underline"
                >
                  {c.name}
                </Link>
                <JoinButton slug={c.slug} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );

  return (
    <AppLayout right={rail}>
      <Link
        to="/news"
        search={{ category: undefined }}
        className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> News
      </Link>
      <article className="panel p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="flair" className="px-1.5 py-0 text-[11px]">
            {n.category}
          </Badge>
          <span>{n.publisher}</span>·<time>{formatDate(n.createdAt)}</time>·<span>{n.market}</span>
          <DemoBadge label="Illustrative" className="ml-auto" />
        </div>
        <h1 className="mt-3 font-display text-2xl font-bold leading-snug">{n.headline}</h1>
        <p className="mt-2 text-[15px] text-muted-foreground">{n.summary}</p>
        <div className="mt-4 space-y-3 text-[15px] leading-relaxed">
          {n.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
        <p className="mt-4 rounded-md bg-warning/10 px-3 py-2 text-xs text-warning">
          Illustrative explainer written for the Kaasu prototype. It is not real reporting and not
          investment advice.
        </p>
        <div className="mt-4 flex flex-wrap gap-1">
          {n.companies.map((c) => (
            <TagLink key={c} tag={c} />
          ))}
        </div>
        <Button className="mt-4" onClick={() => openComposer(discussStory(n))}>
          <MessageSquarePlus /> Discuss this story
        </Button>
      </article>

      <section id="discussions" className="mt-6 scroll-mt-28">
        <h2 className="mb-3 font-display text-lg font-semibold">
          {discussions.length} {discussions.length === 1 ? "discussion" : "discussions"} about this
          story
        </h2>
        <DiscussionFeed
          posts={discussions}
          empty="Nobody has discussed this story yet. Be the first with the button above."
        />
      </section>
    </AppLayout>
  );
}
