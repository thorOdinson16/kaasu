import { Link } from "@tanstack/react-router";
import {
  Flag,
  Lock,
  MessageSquareReply,
  Minus,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Quote,
  ShieldX,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useKaasu } from "@/lib/store";
import { timeAgo } from "@/lib/time";
import type { Comment } from "@/lib/types";
import { cn } from "@/lib/utils";

import { CommentComposer } from "./CommentComposer";
import { EditDialog } from "./EditDialog";
import { UserAvatar } from "./Identity";
import { ContributorBadge } from "./PostMeta";
import { ReportDialog } from "./ReportDialog";
import { RichText } from "./RichText";
import { VerifiedMark } from "./VerifiedMark";
import { VoteControl } from "./VoteControl";

export type CommentSort = "Best" | "Newest" | "Oldest";

/** "> first lines of the comment" plus an attribution, ready to start a reply. */
function quoteOf(c: Comment): string {
  const lines = c.body
    .replace(/^\s*>.*$/gm, "")
    .trim()
    .slice(0, 280)
    .split("\n")
    .map((l) => `> ${l}`);
  return `> **@${c.author}** wrote:\n${lines.join("\n")}\n\n`;
}

function CommentItem({
  comment,
  childrenOf,
  sort,
  depth,
  opAuthor,
  locked,
}: {
  comment: Comment;
  childrenOf: (id: string) => Comment[];
  sort: (list: Comment[]) => Comment[];
  depth: number;
  opAuthor: string;
  locked: boolean;
}) {
  const { state, voteComment, me, deleteOwn, moderate, posts, pinComment } = useKaasu();
  const post = posts.find((p) => p.id === comment.postId);
  const pinned = post?.pinnedCommentId === comment.id;
  const canPin = !!post && (post.author === me.username || me.isModerator) && !comment.removed;
  const [quote, setQuote] = useState<string | undefined>(undefined);
  const [editOpen, setEditOpen] = useState(false);
  const mine = comment.author === me.username && !comment.removed;
  const fail = (what: string) => (e: unknown) =>
    toast.error(what, { description: e instanceof Error ? e.message : undefined });
  const [collapsed, setCollapsed] = useState(false);
  const [replying, setReplying] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const kids = sort(childrenOf(comment.id));
  const vote = state.commentVotes[comment.id];
  const score = comment.votes + (vote ?? 0);
  const countDescendants = (id: string): number =>
    childrenOf(id).reduce((n, c) => n + 1 + countDescendants(c.id), 0);

  return (
    <li className="relative" id={comment.id}>
      <div className="flex gap-2">
        <div className="flex flex-col items-center">
          <UserAvatar username={comment.author} className="size-7 text-[10px]" />
          {!collapsed && (kids.length > 0 || replying) && (
            <button
              aria-label="Collapse thread"
              onClick={() => setCollapsed(true)}
              className="mt-1 w-4 flex-1 cursor-pointer before:mx-auto before:block before:h-full before:w-px before:bg-border hover:before:bg-primary"
            />
          )}
        </div>
        <div className="min-w-0 flex-1 pb-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Link
              to="/profile/$username"
              params={{ username: comment.author }}
              className="font-semibold text-foreground hover:underline"
            >
              {comment.author}
            </Link>
            {comment.author === opAuthor && (
              <span className="rounded bg-primary/15 px-1 text-[10px] font-semibold text-primary">
                OP
              </span>
            )}
            {pinned && (
              <span className="inline-flex items-center gap-0.5 rounded bg-accent px-1 text-[10px] font-semibold text-foreground">
                <Pin className="size-2.5" /> Pinned
              </span>
            )}
            <VerifiedMark note={comment.verified} />
            <ContributorBadge username={comment.author} />
            <span>·</span>
            <time suppressHydrationWarning>{timeAgo(comment.createdAt)}</time>
            {comment.local && <span className="text-primary">· new</span>}
            {comment.editedAt && <span>· edited</span>}
            {collapsed && (
              <button
                onClick={() => setCollapsed(false)}
                className="ml-1 inline-flex items-center gap-1 rounded bg-elevated px-1.5 py-0.5 text-foreground hover:bg-accent"
              >
                <Plus className="size-3" /> {countDescendants(comment.id)} more{" "}
                {countDescendants(comment.id) === 1 ? "reply" : "replies"}
              </button>
            )}
          </div>
          {!collapsed && (
            <>
              {comment.removed ? (
                <p className="mt-1 text-sm italic text-muted-foreground">{comment.body}</p>
              ) : (
                <RichText text={comment.body} className="mt-1 text-sm text-foreground/90" />
              )}
              {!comment.removed && (
                <div className="-ml-1 mt-1 flex flex-wrap items-center gap-1">
                  <VoteControl
                    orientation="horizontal"
                    size="sm"
                    score={score}
                    vote={vote}
                    onVote={(d) => voteComment(comment.id, d)}
                  />
                  {!locked && (
                    <Button variant="subtle" size="xs" onClick={() => setReplying((r) => !r)}>
                      <MessageSquareReply /> Reply
                    </Button>
                  )}
                  {!locked && (
                    <Button
                      variant="subtle"
                      size="xs"
                      aria-label="Quote and reply"
                      onClick={() => {
                        setQuote(quoteOf(comment));
                        setReplying(true);
                      }}
                    >
                      <Quote />
                    </Button>
                  )}
                  {canPin && (
                    <Button
                      variant="subtle"
                      size="xs"
                      aria-label={pinned ? "Unpin comment" : "Pin comment"}
                      onClick={() =>
                        pinComment(comment.postId, pinned ? null : comment.id).catch(
                          fail("Couldn't change the pin"),
                        )
                      }
                    >
                      {pinned ? <PinOff /> : <Pin />}
                    </Button>
                  )}
                  {kids.length > 0 && (
                    <Button variant="subtle" size="xs" onClick={() => setCollapsed(true)}>
                      <Minus /> Collapse
                    </Button>
                  )}
                  {mine ? (
                    <>
                      <Button
                        variant="subtle"
                        size="xs"
                        onClick={() => setEditOpen(true)}
                        aria-label="Edit comment"
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="subtle"
                        size="xs"
                        aria-label="Delete comment"
                        onClick={() => {
                          if (!window.confirm("Delete this comment?")) return;
                          deleteOwn("comment", comment.id).catch(fail("Couldn't delete"));
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="subtle"
                      size="xs"
                      onClick={() => setReportOpen(true)}
                      aria-label="Report comment"
                    >
                      <Flag />
                    </Button>
                  )}
                  {me.isModerator && !mine && (
                    <Button
                      variant="subtle"
                      size="xs"
                      aria-label="Remove comment (moderator)"
                      onClick={() => {
                        if (!window.confirm("Remove this comment for everyone?")) return;
                        moderate("comment", comment.id, "remove").catch(fail("Couldn't remove"));
                      }}
                    >
                      <ShieldX />
                    </Button>
                  )}
                  <ReportDialog
                    targetId={comment.id}
                    open={reportOpen}
                    onOpenChange={setReportOpen}
                  />
                  <EditDialog
                    target={{ kind: "comment", comment }}
                    open={editOpen}
                    onOpenChange={setEditOpen}
                  />
                </div>
              )}
              {replying && (
                <div className="mt-2">
                  <CommentComposer
                    postId={comment.postId}
                    parentId={comment.id}
                    autoFocus
                    initialText={quote}
                    onDone={() => {
                      setReplying(false);
                      setQuote(undefined);
                    }}
                    placeholder={`Reply to ${comment.author}…`}
                  />
                </div>
              )}
              {kids.length > 0 && (
                <ul className={cn("mt-3 space-y-1", depth >= 5 && "-ml-6")}>
                  {kids.map((k) => (
                    <CommentItem
                      key={k.id}
                      comment={k}
                      childrenOf={childrenOf}
                      sort={sort}
                      depth={depth + 1}
                      opAuthor={opAuthor}
                      locked={locked}
                    />
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>
    </li>
  );
}

export function CommentThread({
  postId,
  opAuthor,
  locked = false,
}: {
  postId: string;
  opAuthor: string;
  locked?: boolean;
}) {
  const { commentsFor, state, loadComments, me, posts } = useKaasu();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  useEffect(() => {
    setLoading(true);
    setLoadError(false);
    loadComments(postId)
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
    // fetch once per discussion; loadComments changes identity as state changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId]);
  const [sortBy, setSortBy] = useState<CommentSort>("Best");
  const all = commentsFor(postId);

  const childrenOf = useMemo(() => {
    const map = new Map<string | null, Comment[]>();
    for (const c of all) map.set(c.parentId, [...(map.get(c.parentId) ?? []), c]);
    return (id: string | null) => map.get(id) ?? [];
  }, [all]);

  const sort = (list: Comment[]) => {
    const s = (c: Comment) => c.votes + (state.commentVotes[c.id] ?? 0);
    if (sortBy === "Newest") return [...list].sort((a, b) => b.createdAt - a.createdAt);
    if (sortBy === "Oldest") return [...list].sort((a, b) => a.createdAt - b.createdAt);
    // Best: score, but your own fresh comments surface first so you can see them land.
    return [...list].sort((a, b) => Number(!!b.local) - Number(!!a.local) || s(b) - s(a));
  };

  const pinnedId = posts.find((p) => p.id === postId)?.pinnedCommentId;
  const roots = sort(childrenOf(null)).sort(
    (a, b) => Number(b.id === pinnedId) - Number(a.id === pinnedId),
  );

  return (
    <section id="comments" className="scroll-mt-28">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold">
          {all.length} {all.length === 1 ? "comment" : "comments"}
        </h2>
        <div className="flex items-center gap-1 text-xs" role="group" aria-label="Sort comments">
          <span className="mr-1 text-muted-foreground">Sort by</span>
          {(["Best", "Newest", "Oldest"] as const).map((s) => (
            <Button
              key={s}
              size="xs"
              variant={sortBy === s ? "selected" : "subtle"}
              onClick={() => setSortBy(s)}
              aria-pressed={sortBy === s}
            >
              {s}
            </Button>
          ))}
        </div>
      </div>
      <div className="mb-6">
        {locked && !me.isModerator ? (
          <p className="flex items-center gap-2 rounded-md border bg-surface px-3 py-3 text-sm text-muted-foreground">
            <Lock className="size-4" /> This discussion is locked. New comments are turned off.
          </p>
        ) : (
          <CommentComposer postId={postId} />
        )}
      </div>
      {loading && all.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Loading comments…</p>
      ) : loadError && all.length === 0 ? (
        <p className="py-6 text-center text-sm text-down">
          Couldn't load comments. Refresh to try again.
        </p>
      ) : roots.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No comments yet. Start the conversation — thoughtful questions count too.
        </div>
      ) : (
        <ul className="space-y-1">
          {roots.map((c) => (
            <CommentItem
              key={c.id}
              comment={c}
              childrenOf={childrenOf}
              sort={sort}
              depth={0}
              opAuthor={opAuthor}
              locked={locked && !me.isModerator}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
