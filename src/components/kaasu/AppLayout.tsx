import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { LeftSidebar } from "./LeftSidebar";

/**
 * Three-column community layout: left (~20%) · feed (~55%) · right (~25%).
 * Below xl the right rail drops under the feed; below lg the left rail moves into the menu sheet.
 */
export function AppLayout({
  children,
  right,
  className,
}: {
  children: ReactNode;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto max-w-[1440px] px-3 sm:px-4", className)}>
      <div className="grid gap-5 py-5 lg:grid-cols-[minmax(200px,20fr)_minmax(0,80fr)] xl:grid-cols-[minmax(0,20fr)_minmax(0,55fr)_minmax(0,25fr)]">
        <aside aria-label="Navigation and communities" className="hidden lg:block">
          <div className="sticky top-[6.5rem] max-h-[calc(100vh-7.5rem)] overflow-y-auto pb-6 pr-1 scrollbar-none">
            <LeftSidebar />
          </div>
        </aside>
        <main id="main" tabIndex={-1} className="min-w-0 outline-none">
          {children}
        </main>
        {right && (
          <aside
            aria-label="Related context"
            className="min-w-0 space-y-4 lg:col-start-2 xl:col-start-auto"
          >
            <div className="space-y-4">{right}</div>
          </aside>
        )}
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  );
}
