import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, FileText } from "lucide-react";

import { AppLayout } from "@/components/kaasu/AppLayout";
import { BothSidesPanel } from "@/components/kaasu/BothSidesPanel";
import { CommentThread } from "@/components/kaasu/CommentThread";
import { NotFoundPanel } from "@/components/kaasu/Page";
import { PostActions } from "@/components/kaasu/PostActions";
import { PostMeta } from "@/components/kaasu/PostMeta";
import { PredictionBadge } from "@/components/kaasu/PredictionBadge";
import { RichText } from "@/components/kaasu/RichText";
import { InstrumentSummaryCard, StockSummaryCard } from "@/components/kaasu/StockSummaryCard";
import { TagLink } from "@/components/kaasu/TagLink";
import { VoteControl } from "@/components/kaasu/VoteControl";
import { TrendingDiscussionsWidget } from "@/components/kaasu/Widgets";
import { bothSidesFor } from "@/data/both-sides";
import { getPostMeta } from "@/lib/api.functions";
import { newsById } from "@/data/news";
import { useKaasu } from "@/lib/store";
import { timeAgo } from "@/lib/time";

export const Route = createFileRoute("/discussion/$id")({
  // Public facts for the page title and link previews; also rendered on the server for crawlers.
  loader: ({ params }) => getPostMeta({ data: { id: params.id } }),
  head: ({ loaderData }) =>
    loaderData
      ? {
          meta: [
            { title: `${loaderData.title} — Kaasu` },
            { name: "description", content: loaderData.description },
            { property: "og:title", content: loaderData.title },
            { property: "og:description", content: loaderData.description },
            { property: "og:type", content: "article" },
            { property: "article:author", content: loaderData.author },
            {
              property: "article:published_time",
              content: new Date(loaderData.createdAt).toISOString(),
            },
          ],
          scripts: [
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "DiscussionForumPosting",
                headline: loaderData.title,
                articleBody: loaderData.description,
                author: { "@type": "Person", name: loaderData.author },
                datePublished: new Date(loaderData.createdAt).toISOString(),
                ...(loaderData.editedAt
                  ? { dateModified: new Date(loaderData.editedAt).toISOString() }
                  : {}),
              }).replace(/</g, "\u003c"),
            },
          ],
        }
      : { meta: [{ title: "Discussion — Kaasu" }] },
  component: Discussion,
});

function Discussion() {
  const { id } = Route.useParams();
  const { posts, score, state, votePost, commentCount } = useKaasu();
  const post = posts.find((p) => p.id === id);
  if (!post) return <NotFoundPanel what="Discussion" />;

  const news = post.newsId ? newsById(post.newsId) : undefined;
  const subject = post.companies[0] ?? post.instruments[0];
  const bs = subject ? bothSidesFor(subject) : undefined;
  const r = post.research;

  const rail = (
    <>
      {post.companies.map((s) => (
        <StockSummaryCard key={s} symbol={s} />
      ))}
      {post.instruments.map((i) => (
        <InstrumentSummaryCard key={i} id={i} />
      ))}
      {bs && <BothSidesPanel data={bs} compact />}
      <TrendingDiscussionsWidget exclude={post.id} />
    </>
  );

  return (
    <AppLayout right={rail}>
      <Link
        to="/"
        search={{ tab: undefined }}
        className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to feed
      </Link>
      <article className="panel flex gap-3 p-4 sm:p-5">
        <div className="pt-0.5">
          <VoteControl
            score={score(post)}
            vote={state.postVotes[post.id]}
            onVote={(d) => votePost(post.id, d)}
          />
        </div>
        <div className="min-w-0 flex-1">
          <PostMeta
            community={post.community}
            author={post.author}
            createdAt={post.createdAt}
            flair={post.flair}
            verified={post.verified}
          />
          {(post.editedAt || post.locked) && (
            <div className="mt-1 flex gap-3 text-[11px] text-muted-foreground">
              {post.editedAt && <span>Edited {timeAgo(post.editedAt)}</span>}
              {post.locked && <span className="text-warning">Locked by a moderator</span>}
            </div>
          )}
          <h1 className="mt-2 font-display text-xl font-bold leading-snug sm:text-2xl">
            {post.title}
          </h1>
          {post.prediction && (
            <div className="mt-3">
              <PredictionBadge p={post.prediction} />
            </div>
          )}
          <RichText
            text={post.body}
            className="mt-3 whitespace-pre-line text-[15px] leading-relaxed"
          />
          {post.image && (
            <img src={post.image} alt="" className="mt-3 max-h-96 rounded-md border object-cover" />
          )}
          {post.link && (
            <a
              href={post.link}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-3 inline-flex items-center gap-1.5 text-sm text-info hover:underline"
            >
              <ExternalLink className="size-3.5" /> {post.link}
            </a>
          )}
          {news && (
            <Link
              to="/news/$id"
              params={{ id: news.id }}
              className="mt-3 block rounded-md bg-info/10 px-3 py-2 text-sm text-info hover:bg-info/15"
            >
              Linked story: {news.headline}
            </Link>
          )}
          {r && (
            <div className="mt-4 space-y-3 rounded-lg border bg-surface/50 p-4 text-sm">
              <div className="flex items-center gap-2 font-display font-semibold text-primary">
                <FileText className="size-4" /> Structured analysis · {r.horizon} horizon
              </div>
              {(
                [
                  ["Thesis", r.thesis],
                  ["Evidence", r.evidence],
                  ["Key assumptions", r.assumptions],
                  ["Risks and opposing views", r.risks],
                  ["Sources", r.sources],
                ] as const
              )
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k}>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {k}
                    </div>
                    <p className="mt-0.5 whitespace-pre-line leading-relaxed">{v}</p>
                  </div>
                ))}
              {r.metrics.length > 0 && (
                <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {r.metrics.map((m) => (
                    <div key={m.label} className="rounded-md bg-elevated px-3 py-2">
                      <dt className="text-[11px] text-muted-foreground">{m.label}</dt>
                      <dd className="num text-sm font-medium">{m.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <p className="text-[11px] text-muted-foreground">
                Community opinion, not investment advice. Sources are cited by the author and not
                verified by Kaasu.
              </p>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-1">
            {post.tags.map((t) => (
              <TagLink key={t} tag={t} />
            ))}
          </div>
          <div className="-ml-2 mt-2">
            <PostActions postId={post.id} comments={commentCount(post.id)} linkComments={false} />
          </div>
        </div>
      </article>
      <div className="mt-6">
        <CommentThread postId={post.id} opAuthor={post.author} locked={!!post.locked} />
      </div>
    </AppLayout>
  );
}
