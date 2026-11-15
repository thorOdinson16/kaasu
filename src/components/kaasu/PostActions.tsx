import { Link } from "@tanstack/react-router";
import {
  Bookmark,
  EyeOff,
  Flag,
  Lock,
  LockOpen,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Share2,
  ShieldX,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { copyLink } from "@/lib/links";
import { useKaasu } from "@/lib/store";
import { cn } from "@/lib/utils";

import { EditDialog } from "./EditDialog";
import { ReportDialog } from "./ReportDialog";

export function PostActions({
  postId,
  comments,
  linkComments = true,
}: {
  postId: string;
  comments: number;
  linkComments?: boolean;
}) {
  const { state, toggleBookmark, hidePost, posts, me, deleteOwn, moderate } = useKaasu();
  const [reportOpen, setReportOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const post = posts.find((p) => p.id === postId);
  const mine = !!post && post.author === me.username;
  const saved = state.bookmarks.includes(postId);

  return (
    <div className="flex items-center gap-0.5 text-muted-foreground">
      {linkComments ? (
        <Button variant="subtle" size="xs" asChild>
          <Link to="/discussion/$id" params={{ id: postId }} hash="comments">
            <MessageSquare /> {comments} {comments === 1 ? "comment" : "comments"}
          </Link>
        </Button>
      ) : (
        <span className="inline-flex h-7 items-center gap-2 px-2 text-xs">
          <MessageSquare className="size-4" /> {comments} {comments === 1 ? "comment" : "comments"}
        </span>
      )}
      <Button
        variant="subtle"
        size="xs"
        onClick={async () => {
          const ok = await copyLink(`/discussion/${postId}`);
          toast(ok ? "Link copied to clipboard" : "Couldn't access the clipboard");
        }}
      >
        <Share2 /> Share
      </Button>
      <Button
        variant="subtle"
        size="xs"
        aria-pressed={saved}
        className={cn(saved && "text-primary")}
        onClick={() => {
          toggleBookmark(postId);
          toast(saved ? "Removed from Saved" : "Saved to your collection");
        }}
      >
        <Bookmark className={cn(saved && "fill-current")} /> {saved ? "Saved" : "Save"}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="subtle" size="icon-sm" aria-label="More options" className="size-7">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {mine && post && (
            <>
              <DropdownMenuItem onSelect={() => setEditOpen(true)}>
                <Pencil /> Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={async () => {
                  if (!window.confirm("Delete this post? This can't be undone.")) return;
                  try {
                    await deleteOwn("post", postId);
                    toast("Post deleted");
                  } catch (e) {
                    toast.error("Couldn't delete", {
                      description: e instanceof Error ? e.message : undefined,
                    });
                  }
                }}
              >
                <Trash2 /> Delete
              </DropdownMenuItem>
            </>
          )}
          {!mine && (
            <DropdownMenuItem onSelect={() => setReportOpen(true)}>
              <Flag /> Report
            </DropdownMenuItem>
          )}
          {me.isModerator && post && (
            <>
              <DropdownMenuItem
                onSelect={async () => {
                  try {
                    await moderate("post", postId, post.locked ? "unlock" : "lock");
                    toast(post.locked ? "Discussion unlocked" : "Discussion locked");
                  } catch (e) {
                    toast.error("Couldn't update", {
                      description: e instanceof Error ? e.message : undefined,
                    });
                  }
                }}
              >
                {post.locked ? <LockOpen /> : <Lock />} {post.locked ? "Unlock" : "Lock"} (mod)
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={async () => {
                  if (!window.confirm("Remove this post for everyone?")) return;
                  try {
                    await moderate("post", postId, "remove");
                    toast("Post removed");
                  } catch (e) {
                    toast.error("Couldn't remove", {
                      description: e instanceof Error ? e.message : undefined,
                    });
                  }
                }}
              >
                <ShieldX /> Remove (mod)
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuItem
            onSelect={() => {
              hidePost(postId);
              toast("Post hidden from your feeds");
            }}
          >
            <EyeOff /> Hide
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ReportDialog targetId={postId} open={reportOpen} onOpenChange={setReportOpen} />
      {post && (
        <EditDialog target={{ kind: "post", post }} open={editOpen} onOpenChange={setEditOpen} />
      )}
    </div>
  );
}
