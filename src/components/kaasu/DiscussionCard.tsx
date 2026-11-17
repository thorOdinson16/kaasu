import { Link, useNavigate } from "@tanstack/react-router";
import { FileText, Newspaper } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { newsById } from "@/data/news";
import { useKaasu } from "@/lib/store";
import type { Post } from "@/lib/types";
import { cn } from "@/lib/utils";

import { PostActions } from "./PostActions";
import { PostMeta } from "./PostMeta";
import { PredictionBadge } from "./PredictionBadge";
import { plainPreview } from "./RichText";
import { CompanyChip } from "./StockSummaryCard";
import { TagLink } from "./TagLink";
import { VoteControl } from "./VoteControl";

export function DiscussionCard({
  post,
  showCommunity = true,
  compact = false,
}: {
  post: Post;
  showCommunity?: boolean;
  compact?: boolean;
}) {
  const { score, state, votePost, commentCount } = useKaasu();
  const navigate = useNavigate();
  const fresh = post.local && Date.now() - post.createdAt < 2 * 3_600_000;
  const news = post.newsId ? newsById(post.newsId) : undefined;

  return (
    <article
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a,button,[role=menuitem],[role=dialog]")) return;
        navigate({ to: "/discussion/$id", params: { id: post.id } });
      }}
      className={cn(
        "group flex cursor-pointer gap-3 rounded-lg border border-transparent bg-card px-3 py-3 transition-colors hover:border-border sm:px-4",
        fresh && "border-primary/40",
      )}
    >
      <div className="pt-0.5">
        <VoteControl
          score={score(post)}
          vote={state.postVotes[post.id]}
          onVote={(d) => votePost(post.id, d)}
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <PostMeta
            community={post.community}
            author={post.author}
            createdAt={post.createdAt}
            flair={post.flair}
            showCommunity={showCommunity}
            verified={post.verified}
          />
          {fresh ? (
            <Badge variant="accent" className="shrink-0 text-[10px]">
              Just posted
            </Badge>
          ) : (
            !post.local && (
              <span className="hidden shrink-0 font-mono text-[10px] uppercase tracking-wider text-muted-foreground/80 sm:inline">
                Demo post
              </span>
            )
          )}
        </div>
        <h2 className="mt-1.5 font-display text-[17px] font-semibold leading-snug text-foreground">
          <Link to="/discussion/$id" params={{ id: post.id }} className="hover:text-primary">
            {post.title}
          </Link>
        </h2>
        {!compact && (
          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {plainPreview(post.body)}
          </p>
        )}
        {post.prediction && !compact && (
          <div className="mt-2">
            <PredictionBadge p={post.prediction} compact />
          </div>
        )}
        {post.image && !compact && (
          <img src={post.image} alt="" className="mt-2 max-h-64 rounded-md border object-cover" />
        )}
        {(post.research || news) && !compact && (
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            {post.research && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1 text-primary">
                <FileText className="size-3.5" /> Structured thesis · {post.research.horizon}{" "}
                horizon
              </span>
            )}
            {news && (
              <Link
                to="/news/$id"
                params={{ id: news.id }}
                className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-info/10 px-2 py-1 text-info hover:bg-info/15"
              >
                <Newspaper className="size-3.5 shrink-0" />
                <span className="truncate">{news.headline}</span>
              </Link>
            )}
          </div>
        )}
        {post.companies[0] && !compact && (
          <div className="mt-2.5">
            <CompanyChip symbol={post.companies[0]} />
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {post.tags.map((t) => (
            <TagLink key={t} tag={t} />
          ))}
        </div>
        <div className="-ml-2 mt-1.5">
          <PostActions postId={post.id} comments={commentCount(post.id)} />
        </div>
      </div>
    </article>
  );
}
