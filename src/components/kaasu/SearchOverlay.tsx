import { useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Building2,
  LineChart,
  MessagesSquare,
  Newspaper,
  Search,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useQuotes } from "@/lib/quotes";
import { asContributors, useServerSearch } from "@/lib/use-server-search";
import { EXAMPLE_SEARCHES, runSearch } from "@/lib/search";
import { useKaasu } from "@/lib/store";
import { cn } from "@/lib/utils";

import { Change } from "./Change";
import { CommunityIcon, CompanyLogo, UserAvatar } from "./Identity";

type Group = "Companies" | "Markets" | "Communities" | "Discussions" | "News" | "Contributors";
const FILTERS: ("All" | Group)[] = [
  "All",
  "Companies",
  "Communities",
  "Discussions",
  "News",
  "Markets",
  "Contributors",
];

export function SearchOverlay() {
  const { searchOpen, setSearchOpen, posts } = useKaasu();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === "/" && !(e.target as HTMLElement).closest("input,textarea,[contenteditable]")) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setSearchOpen]);

  const { company, instrument } = useQuotes();
  const { remote } = useServerSearch(q);
  const local = useMemo(() => {
    const base = runSearch(q, posts);
    return {
      ...base,
      companies: base.companies.map(company),
      markets: base.markets.map(instrument),
    };
  }, [q, posts, company, instrument]);
  // Discussions and people come from the server's full-text index once it answers.
  const r = {
    ...local,
    discussions: remote ? remote.posts : local.discussions,
    contributors: remote ? asContributors(remote.users) : local.contributors,
  };
  const close = () => setSearchOpen(false);
  const show = (g: Group) => filter === "All" || filter === g;
  const total =
    r.companies.length +
    r.markets.length +
    r.communities.length +
    r.discussions.length +
    r.news.length +
    r.contributors.length;

  const go = (fn: () => void) => {
    fn();
    close();
  };

  const Item = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => (
    <button
      type="button"
      onClick={() => go(onClick)}
      className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-elevated focus:bg-elevated focus:outline-none"
    >
      {children}
    </button>
  );

  const Section = ({
    title,
    icon: Icon,
    children,
    count,
  }: {
    title: Group;
    icon: typeof Search;
    children: React.ReactNode;
    count: number;
  }) =>
    show(title) && count > 0 ? (
      <div className="py-1">
        <div className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <Icon className="size-3.5" /> {title}
        </div>
        {children}
      </div>
    ) : null;

  const limit = filter === "All" ? 4 : 12;

  return (
    <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
      <DialogContent className="top-[12%] max-w-2xl translate-y-0 gap-0 p-0">
        <DialogTitle className="sr-only">Search Kaasu</DialogTitle>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!q.trim()) return;
            go(() => navigate({ to: "/search", search: { q: q.trim(), type: undefined } }));
          }}
          className="flex items-center gap-3 border-b px-4 pr-12"
        >
          <Search className="size-5 text-muted-foreground" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search companies, tickers, communities, discussions, news…"
            aria-label="Search"
            className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
        </form>
        <div className="flex gap-1 overflow-x-auto border-b px-3 py-2 scrollbar-none">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={cn(
                "shrink-0 rounded-full px-2.5 py-1 text-xs",
                filter === f
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:bg-elevated",
              )}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {!q.trim() ? (
            <div className="p-2">
              <div className="px-1 pb-2 text-xs text-muted-foreground">Try searching for</div>
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_SEARCHES.map((s) => (
                  <button
                    key={s}
                    onClick={() => setQ(s)}
                    className="rounded-full border px-3 py-1.5 text-sm hover:border-primary/50 hover:text-primary"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : total === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No matches for “{q}”. Try a company name, ticker or topic.
            </div>
          ) : (
            <>
              <Section title="Companies" icon={Building2} count={r.companies.length}>
                {r.companies.slice(0, limit).map((c) => (
                  <Item
                    key={c.symbol}
                    onClick={() =>
                      navigate({
                        to: "/stock/$symbol",
                        params: { symbol: c.symbol },
                        search: { tab: undefined },
                      })
                    }
                  >
                    <CompanyLogo symbol={c.symbol} className="size-7 text-[10px]" />
                    <span className="flex-1 truncate">
                      {c.name}{" "}
                      <span className="num text-xs text-muted-foreground">NSE: {c.symbol}</span>
                    </span>
                    <Change pct={c.changePct} />
                  </Item>
                ))}
              </Section>
              <Section title="Markets" icon={LineChart} count={r.markets.length}>
                {r.markets.slice(0, limit).map((i) => (
                  <Item
                    key={i.id}
                    onClick={() => navigate({ to: "/markets/$id", params: { id: i.id } })}
                  >
                    <span className="num w-20 shrink-0 text-xs text-muted-foreground">
                      {i.symbol}
                    </span>
                    <span className="flex-1 truncate">{i.name}</span>
                    <Change pct={i.changePct} />
                  </Item>
                ))}
              </Section>
              <Section title="Communities" icon={Users} count={r.communities.length}>
                {r.communities.slice(0, limit).map((c) => (
                  <Item
                    key={c.slug}
                    onClick={() => navigate({ to: "/community/$slug", params: { slug: c.slug } })}
                  >
                    <CommunityIcon slug={c.slug} />
                    <span className="flex-1 truncate">{c.name}</span>
                    <span className="text-xs text-muted-foreground">{c.handle}</span>
                  </Item>
                ))}
              </Section>
              <Section title="Discussions" icon={MessagesSquare} count={r.discussions.length}>
                {r.discussions.slice(0, limit).map((p) => (
                  <Item
                    key={p.id}
                    onClick={() => navigate({ to: "/discussion/$id", params: { id: p.id } })}
                  >
                    <CommunityIcon slug={p.community} className="size-5" />
                    <span className="line-clamp-1 flex-1">{p.title}</span>
                  </Item>
                ))}
              </Section>
              <Section title="News" icon={Newspaper} count={r.news.length}>
                {r.news.slice(0, limit).map((n) => (
                  <Item
                    key={n.id}
                    onClick={() => navigate({ to: "/news/$id", params: { id: n.id } })}
                  >
                    <Newspaper className="size-4 text-muted-foreground" />
                    <span className="line-clamp-1 flex-1">{n.headline}</span>
                  </Item>
                ))}
              </Section>
              <Section title="Contributors" icon={Users} count={r.contributors.length}>
                {r.contributors.slice(0, limit).map((u) => (
                  <Item
                    key={u.username}
                    onClick={() =>
                      navigate({ to: "/profile/$username", params: { username: u.username } })
                    }
                  >
                    <UserAvatar username={u.username} />
                    <span className="flex-1 truncate">{u.username}</span>
                  </Item>
                ))}
              </Section>
              <button
                onClick={() =>
                  go(() => navigate({ to: "/search", search: { q: q.trim(), type: undefined } }))
                }
                className="mt-1 flex w-full items-center justify-center gap-2 rounded-md border-t px-3 py-2.5 text-sm text-primary hover:bg-elevated"
              >
                See all results for “{q}” <ArrowRight className="size-4" />
              </button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
