import { Link } from "@tanstack/react-router";
import { Fragment, type ReactNode } from "react";

import { companyBySymbol } from "@/data/companies";
import { cn } from "@/lib/utils";

const TOKEN =
  /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|@[A-Za-z0-9_]{2,}|\$[A-Z]{2,12}\b|https?:\/\/[^\s)]+)/g;

function inline(text: string): ReactNode[] {
  return text.split(TOKEN).map((part, i) => {
    if (!part) return null;
    if (part.startsWith("**") && part.endsWith("**"))
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`"))
      return (
        <code key={i} className="num rounded bg-elevated px-1 py-0.5 text-[0.85em]">
          {part.slice(1, -1)}
        </code>
      );
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2)
      return <em key={i}>{part.slice(1, -1)}</em>;
    if (part.startsWith("@"))
      return (
        <Link
          key={i}
          to="/profile/$username"
          params={{ username: part.slice(1) }}
          className="font-medium text-info hover:underline"
        >
          {part}
        </Link>
      );
    if (part.startsWith("$")) {
      const c = companyBySymbol(part.slice(1));
      if (c)
        return (
          <Link
            key={i}
            to="/stock/$symbol"
            params={{ symbol: c.symbol }}
            search={{ tab: undefined }}
            className="num font-medium text-primary hover:underline"
          >
            {part}
          </Link>
        );
    }
    if (part.startsWith("http"))
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="break-all text-info underline-offset-2 hover:underline"
        >
          {part}
        </a>
      );
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/** Lightweight markdown: paragraphs, "- " lists, "> " quotes, **bold**, *italic*, `code`, @mentions, $TICKERS. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className={cn("space-y-3 leading-relaxed", className)}>
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        if (lines.every((l) => l.trim().startsWith("- ")))
          return (
            <ul key={i} className="list-disc space-y-1 pl-5 marker:text-muted-foreground">
              {lines.map((l, j) => (
                <li key={j}>{inline(l.trim().slice(2))}</li>
              ))}
            </ul>
          );
        if (lines.every((l) => l.trim().startsWith(">")))
          return (
            <blockquote key={i} className="border-l-2 border-primary/50 pl-3 text-muted-foreground">
              {lines.map((l, j) => (
                <p key={j}>{inline(l.replace(/^\s*>\s?/, ""))}</p>
              ))}
            </blockquote>
          );
        return (
          <p key={i} className="whitespace-pre-line">
            {inline(block)}
          </p>
        );
      })}
    </div>
  );
}

/** Plain-text preview used in cards (strips markdown markers). */
export function plainPreview(text: string) {
  return text.replace(/\*\*|`|^>\s?|^- /gm, "").replace(/\n+/g, " ");
}
