import { ArrowBigDown, ArrowBigUp } from "lucide-react";

import { fmtCompact } from "@/lib/format";
import { cn } from "@/lib/utils";

export function VoteControl({
  score,
  vote,
  onVote,
  orientation = "vertical",
  size = "md",
}: {
  score: number;
  vote?: 1 | -1 | undefined;
  onVote: (dir: 1 | -1) => void;
  orientation?: "vertical" | "horizontal" | undefined;
  size?: "sm" | "md" | undefined;
}) {
  const icon = size === "sm" ? "size-4" : "size-5";
  return (
    <div
      className={cn(
        "flex items-center",
        orientation === "vertical" ? "flex-col gap-0.5" : "gap-1 rounded-full bg-elevated/60 px-1",
      )}
    >
      <button
        type="button"
        aria-label="Upvote"
        aria-pressed={vote === 1}
        onClick={() => onVote(1)}
        className={cn(
          "rounded p-0.5 transition-colors hover:bg-up/15 hover:text-up",
          vote === 1 ? "text-up" : "text-muted-foreground",
        )}
      >
        <ArrowBigUp className={cn(icon, vote === 1 && "fill-current")} />
      </button>
      <span
        className={cn(
          "num min-w-[2.5ch] text-center text-xs font-semibold",
          vote === 1 ? "text-up" : vote === -1 ? "text-down" : "text-foreground",
        )}
        aria-label={`Score ${score}`}
      >
        {fmtCompact(score)}
      </span>
      <button
        type="button"
        aria-label="Downvote"
        aria-pressed={vote === -1}
        onClick={() => onVote(-1)}
        className={cn(
          "rounded p-0.5 transition-colors hover:bg-down/15 hover:text-down",
          vote === -1 ? "text-down" : "text-muted-foreground",
        )}
      >
        <ArrowBigDown className={cn(icon, vote === -1 && "fill-current")} />
      </button>
    </div>
  );
}
