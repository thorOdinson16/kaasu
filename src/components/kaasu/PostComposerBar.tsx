import {
  Eye,
  FileText,
  HelpCircle,
  MessageSquarePlus,
  Newspaper,
  PenSquare,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useKaasu, type ComposerPrefill } from "@/lib/store";

import { UserAvatar } from "./Identity";

const QUICK: { label: string; icon: typeof PenSquare; prefill: ComposerPrefill }[] = [
  { label: "Discussion", icon: MessageSquarePlus, prefill: { flair: "Discussion" } },
  { label: "Question", icon: HelpCircle, prefill: { flair: "Question" } },
  { label: "Analysis", icon: FileText, prefill: { mode: "analysis", flair: "Analysis" } },
  { label: "Observation", icon: Eye, prefill: { flair: "Market Update" } },
  { label: "News", icon: Newspaper, prefill: { flair: "News" } },
  { label: "Bullish thesis", icon: TrendingUp, prefill: { mode: "analysis", flair: "Bullish" } },
  { label: "Bearish thesis", icon: TrendingDown, prefill: { mode: "analysis", flair: "Bearish" } },
];

export function PostComposerBar({
  base = {},
  placeholder = "What's happening in the markets?",
}: {
  base?: ComposerPrefill;
  placeholder?: string;
}) {
  const { openComposer, me } = useKaasu();
  return (
    <div className="panel p-3">
      <div className="flex items-center gap-3">
        <UserAvatar username={me.username} className="size-9 text-xs" />
        <button
          type="button"
          onClick={() => openComposer(base)}
          className="h-10 flex-1 rounded-md border bg-surface px-3 text-left text-sm text-muted-foreground transition-colors hover:border-primary/50"
        >
          {placeholder}
        </button>
        <Button onClick={() => openComposer(base)} className="hidden sm:inline-flex">
          <PenSquare /> Create Post
        </Button>
      </div>
      <div className="mt-2.5 flex gap-1 overflow-x-auto scrollbar-none">
        {QUICK.map((q) => (
          <Button
            key={q.label}
            variant="subtle"
            size="xs"
            onClick={() => openComposer({ ...base, ...q.prefill })}
            className="shrink-0"
          >
            <q.icon /> {q.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
