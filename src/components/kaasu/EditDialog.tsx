import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useKaasu } from "@/lib/store";
import type { Comment, Post } from "@/lib/types";

/** Edit your own post (title, text, tags) or comment (text). */
export function EditDialog({
  target,
  open,
  onOpenChange,
}: {
  target: { kind: "post"; post: Post } | { kind: "comment"; comment: Comment };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { editPost, editComment } = useKaasu();
  const isPost = target.kind === "post";
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (target.kind === "post") {
      setTitle(target.post.title);
      setBody(target.post.body);
      setTags(target.post.tags.join(", "));
    } else {
      setBody(target.comment.body);
    }
    // reset only when the dialog opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const valid = isPost
    ? title.trim().length >= 8 && body.trim().length >= 1
    : body.trim().length >= 2;

  const save = async () => {
    setSaving(true);
    try {
      if (target.kind === "post") {
        await editPost(target.post.id, {
          title: title.trim(),
          body,
          tags: tags
            .split(/[,\s]+/)
            .map((t) => t.replace(/^#/, "").trim())
            .filter(Boolean)
            .slice(0, 20),
        });
      } else {
        await editComment(target.comment.id, body);
      }
      toast.success("Saved");
      onOpenChange(false);
    } catch (e) {
      toast.error("Couldn't save", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{isPost ? "Edit your post" : "Edit your comment"}</DialogTitle>
          <DialogDescription>Edits are marked “edited” for readers.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {isPost && (
            <div className="space-y-1.5">
              <Label htmlFor="edit-title">Title</Label>
              <Input id="edit-title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="edit-body">{isPost ? "Text" : "Comment"}</Label>
            <Textarea
              id="edit-body"
              rows={isPost ? 8 : 4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </div>
          {isPost && (
            <div className="space-y-1.5">
              <Label htmlFor="edit-tags">Tags</Label>
              <Input
                id="edit-tags"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="e.g. Valuation, QuarterlyResults"
              />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="subtle" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!valid || saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
