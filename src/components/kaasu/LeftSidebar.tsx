import { Link } from "@tanstack/react-router";
import { Activity, Bookmark, Clock, Compass, Flame, Home, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { communities } from "@/data/communities";
import { useKaasu } from "@/lib/store";
import { cn } from "@/lib/utils";

import { CommunityIcon } from "./Identity";

const MAIN = [
  { label: "Home", icon: Home, to: "/", tab: undefined },
  { label: "Popular", icon: Flame, to: "/", tab: "popular" },
  { label: "Latest", icon: Clock, to: "/", tab: "latest" },
  { label: "Following", icon: Users, to: "/", tab: "following" },
] as const;

const CATEGORIES = [
  { label: "Equities", kind: "equities" },
  { label: "Indices", kind: "index" },
  { label: "Commodities", kind: "commodity" },
  { label: "Forex", kind: "forex" },
  { label: "Bonds", kind: "bond" },
  { label: "Crypto", kind: "crypto" },
  { label: "Global Economy", kind: "global" },
] as const;

// Illustrative activity indicators for the demo — communities with posts in the last few hours.
const ACTIVE = new Set(["indian-markets", "stock-analysis", "banking-finance", "macroeconomics"]);

const item =
  "flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-elevated hover:text-foreground";

export function LeftSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { state } = useKaasu();
  const joined = communities.filter((c) => state.joined.includes(c.slug));

  return (
    <nav aria-label="Communities and discovery" className="space-y-6 text-sm">
      <div className="space-y-0.5">
        {MAIN.map((m) => (
          <Link
            key={m.label}
            to={m.to}
            search={{ tab: m.tab }}
            onClick={onNavigate}
            className={item}
            activeOptions={{ exact: true, includeSearch: true }}
            activeProps={{ className: "bg-elevated text-foreground font-medium" }}
          >
            <m.icon className="size-4" /> {m.label}
          </Link>
        ))}
        <Link
          to="/saved"
          onClick={onNavigate}
          className={item}
          activeProps={{ className: "bg-elevated text-foreground font-medium" }}
        >
          <Bookmark className="size-4" /> Saved
          {state.bookmarks.length > 0 && (
            <span className="num ml-auto text-xs">{state.bookmarks.length}</span>
          )}
        </Link>
        <Link
          to="/activity"
          onClick={onNavigate}
          className={item}
          activeProps={{ className: "bg-elevated text-foreground font-medium" }}
        >
          <Activity className="size-4" /> My Activity
        </Link>
      </div>

      <div>
        <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Your communities
        </div>
        <div className="space-y-0.5">
          {joined.length === 0 && (
            <p className="px-3 py-2 text-xs text-muted-foreground">
              You haven't joined any communities yet.
            </p>
          )}
          {joined.map((c) => (
            <Link
              key={c.slug}
              to="/community/$slug"
              params={{ slug: c.slug }}
              onClick={onNavigate}
              className={cn(item, "py-1.5")}
              activeProps={{ className: "bg-elevated text-foreground" }}
            >
              <CommunityIcon slug={c.slug} />
              <span className="flex-1 truncate">{c.name}</span>
              {ACTIVE.has(c.slug) && (
                <span
                  className="size-1.5 animate-pulse-dot rounded-full bg-primary"
                  title="Active now (demo)"
                />
              )}
            </Link>
          ))}
        </div>
        <Button variant="soft" size="sm" className="mt-2 w-full" asChild>
          <Link to="/communities" onClick={onNavigate}>
            <Compass /> Discover Communities
          </Link>
        </Button>
      </div>

      <div>
        <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Market categories
        </div>
        <div className="flex flex-wrap gap-1.5 px-2">
          {CATEGORIES.map((c) => (
            <Link
              key={c.kind}
              to="/markets"
              search={{ view: c.kind }}
              onClick={onNavigate}
              className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground"
            >
              {c.label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
