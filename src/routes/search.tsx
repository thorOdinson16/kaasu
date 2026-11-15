import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Search as SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { Change } from "@/components/kaasu/Change";
import { DiscussionCard } from "@/components/kaasu/DiscussionCard";
import { CommunityIcon, CompanyLogo, UserAvatar } from "@/components/kaasu/Identity";
import { Page, SectionTitle } from "@/components/kaasu/Page";
import { Input } from "@/components/ui/input";
import { useQuotes } from "@/lib/quotes";
import { asContributors, useServerSearch } from "@/lib/use-server-search";
import { EXAMPLE_SEARCHES, runSearch, SEARCH_TYPES, type SearchType } from "@/lib/search";
import { useKaasu } from "@/lib/store";
import { formatDate } from "@/lib/time";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/search")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { q?: string | undefined; type?: string | undefined } => ({
    q: typeof s["q"] === "string" ? s["q"] : undefined,
    type: typeof s["type"] === "string" ? s["type"] : undefined,
  }),
  head: () => ({ meta: [{ title: "Search — Kaasu" }] }),
  component: SearchPage,
});

function SearchPage() {
  const { q = "", type } = Route.useSearch();
  const navigate = useNavigate();
  const { posts } = useKaasu();
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);
  const active: SearchType = SEARCH_TYPES.find((t) => t === type) ?? "all";
  const { company, instrument } = useQuotes();
  const { remote } = useServerSearch(q);
  const found = q.trim() ? runSearch(q, posts) : null;
  const r = found && {
    ...found,
    companies: found.companies.map(company),
    markets: found.markets.map(instrument),
    discussions: remote ? remote.posts : found.discussions,
    contributors: remote ? asContributors(remote.users) : found.contributors,
  };
  const show = (t: SearchType) => active === "all" || active === t;
  const total = r
    ? r.companies.length +
      r.markets.length +
      r.communities.length +
      r.discussions.length +
      r.news.length +
      r.contributors.length
    : 0;

  return (
    <Page>
      <h1 className="sr-only">Search</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void navigate({ to: "/search", search: { q: text.trim() || undefined, type } });
        }}
        className="relative"
      >
        <SearchIcon className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search companies, communities, discussions, news…"
          className="h-11 pl-9"
          aria-label="Search"
          autoFocus
        />
      </form>
      <div className="my-4 flex gap-1 overflow-x-auto scrollbar-none">
        {SEARCH_TYPES.map((t) => (
          <Link
            key={t}
            to="/search"
            search={{ q: q || undefined, type: t === "all" ? undefined : t }}
            className={cn(
              "shrink-0 rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors",
              active === t
                ? "bg-elevated text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t}
          </Link>
        ))}
      </div>

      {!r && (
        <div className="panel p-6">
          <h1 className="font-display font-semibold">Try searching for</h1>
          <div className="mt-3 flex flex-wrap gap-2">
            {EXAMPLE_SEARCHES.map((s) => (
              <Link
                key={s}
                to="/search"
                search={{ q: s, type: undefined }}
                className="rounded-md bg-elevated px-3 py-1.5 text-sm hover:text-primary"
              >
                {s}
              </Link>
            ))}
          </div>
        </div>
      )}

      {r && total === 0 && (
        <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
          Nothing found for “{q}”. Try a company name, ticker or topic.
        </div>
      )}

      {r && total > 0 && (
        <div className="space-y-6">
          {show("companies") && r.companies.length > 0 && (
            <section>
              <SectionTitle>Companies</SectionTitle>
              <div className="panel divide-y">
                {r.companies.map((c) => (
                  <Link
                    key={c.symbol}
                    to="/stock/$symbol"
                    params={{ symbol: c.symbol }}
                    search={{ tab: undefined }}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-elevated/50"
                  >
                    <CompanyLogo symbol={c.symbol} className="size-8 text-[10px]" />
                    <span className="flex-1 truncate text-sm">
                      {c.name}{" "}
                      <span className="num text-xs text-muted-foreground">NSE: {c.symbol}</span>
                    </span>
                    <Change pct={c.changePct} />
                  </Link>
                ))}
              </div>
            </section>
          )}
          {show("markets") && r.markets.length > 0 && (
            <section>
              <SectionTitle>Markets</SectionTitle>
              <div className="panel divide-y">
                {r.markets.map((i) => (
                  <Link
                    key={i.id}
                    to="/markets/$id"
                    params={{ id: i.id }}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-elevated/50"
                  >
                    <span className="num w-20 shrink-0 text-xs text-muted-foreground">
                      {i.symbol}
                    </span>
                    <span className="flex-1 truncate text-sm">{i.name}</span>
                    <Change pct={i.changePct} />
                  </Link>
                ))}
              </div>
            </section>
          )}
          {show("communities") && r.communities.length > 0 && (
            <section>
              <SectionTitle>Communities</SectionTitle>
              <div className="panel divide-y">
                {r.communities.map((c) => (
                  <Link
                    key={c.slug}
                    to="/community/$slug"
                    params={{ slug: c.slug }}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-elevated/50"
                  >
                    <CommunityIcon slug={c.slug} className="size-8" />
                    <span className="flex-1 truncate text-sm">{c.name}</span>
                    <span className="text-xs text-muted-foreground">{c.handle}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
          {show("discussions") && r.discussions.length > 0 && (
            <section>
              <SectionTitle>Discussions</SectionTitle>
              <div className="space-y-2">
                {r.discussions.map((p) => (
                  <DiscussionCard key={p.id} post={p} compact />
                ))}
              </div>
            </section>
          )}
          {show("news") && r.news.length > 0 && (
            <section>
              <SectionTitle>News</SectionTitle>
              <div className="panel divide-y">
                {r.news.map((n) => (
                  <Link
                    key={n.id}
                    to="/news/$id"
                    params={{ id: n.id }}
                    className="block px-4 py-2.5 hover:bg-elevated/50"
                  >
                    <div className="text-sm">{n.headline}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {n.publisher} · {formatDate(n.createdAt)}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
          {show("contributors") && r.contributors.length > 0 && (
            <section>
              <SectionTitle>Contributors</SectionTitle>
              <div className="panel divide-y">
                {r.contributors.map((u) => (
                  <Link
                    key={u.username}
                    to="/profile/$username"
                    params={{ username: u.username }}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-elevated/50"
                  >
                    <UserAvatar username={u.username} className="size-8" />
                    <span className="flex-1 truncate text-sm">{u.username}</span>
                    <span className="text-xs text-muted-foreground">{u.interests[0]}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </Page>
  );
}
