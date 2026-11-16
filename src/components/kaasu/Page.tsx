import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Single-column page container for pages that don't need the three-column community layout. */
export function Page({
  children,
  className,
  wide = false,
}: {
  children: ReactNode;
  className?: string;
  wide?: boolean;
}) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className={cn(
        "mx-auto px-4 py-6 outline-none",
        wide ? "max-w-[1200px]" : "max-w-3xl",
        className,
      )}
    >
      {children}
    </main>
  );
}

export function NotFoundPanel({ what }: { what: string }) {
  return (
    <Page>
      <div className="panel p-10 text-center">
        <h1 className="font-display text-xl font-semibold">{what} not found</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          It may have been hidden, or the link is wrong. Everything on Kaasu right now is demo
          content.
        </p>
        <Button asChild className="mt-4">
          <Link to="/" search={{ tab: undefined }}>
            Back to the feed
          </Link>
        </Button>
      </div>
    </Page>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="font-display text-lg font-semibold">{children}</h2>
      {action}
    </div>
  );
}

export function Chip({
  active,
  children,
  className,
}: {
  active?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
        active ? "bg-elevated text-foreground" : "text-muted-foreground hover:text-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}
