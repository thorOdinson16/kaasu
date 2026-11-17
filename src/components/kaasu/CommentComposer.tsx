import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useKaasu } from "@/lib/store";

import { MarkdownEditor } from "./MarkdownEditor";

export function CommentComposer({
  postId,
  parentId = null,
  onDone,
  autoFocus,
  initialText = "",
  placeholder = "Write a comment… Use @ to mention and $ to tag a company.",
}: {
  postId: string;
  parentId?: string | null;
  onDone?: () => void;
  autoFocus?: boolean;
  initialText?: string | undefined;
  placeholder?: string;
}) {
  const { addComment, me, isSignedIn, authMode } = useKaasu();
  const [text, setText] = useState(initialText);
  const submit = () => {
    const body = text.trim();
    if (body.length < 2) return;
    addComment(postId, parentId, body);
    setText("");
    toast.success(
      parentId ? "Reply added" : "Comment added",
      authMode === "supabase" ? {} : { description: "Saved to the local database (prototype)." },
    );
    onDone?.();
  };
  return (
    <div className="space-y-2">
      <MarkdownEditor
        value={text}
        onChange={setText}
        rows={parentId ? 2 : 3}
        autoFocus={autoFocus}
        placeholder={placeholder}
        ariaLabel={parentId ? "Write a reply" : "Write a comment"}
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          Commenting as <span className="font-medium text-foreground">{me.username}</span>
          {!isSignedIn && " (demo guest)"}
        </span>
        <div className="flex gap-2">
          {onDone && (
            <Button size="sm" variant="subtle" onClick={onDone}>
              Cancel
            </Button>
          )}
          <Button size="sm" onClick={submit} disabled={text.trim().length < 2}>
            {parentId ? "Reply" : "Comment"}
          </Button>
        </div>
      </div>
    </div>
  );
}
