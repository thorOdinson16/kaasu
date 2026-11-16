import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { AppLayout } from "@/components/kaasu/AppLayout";
import { BothSidesPanel } from "@/components/kaasu/BothSidesPanel";
import { Change } from "@/components/kaasu/Change";
import { DiscussionFeed } from "@/components/kaasu/DiscussionFeed";
import { CommunityIcon } from "@/components/kaasu/Identity";
import { LiveHeadlines } from "@/components/kaasu/LiveHeadlines";
import { NotFoundPanel } from "@/components/kaasu/Page";
import { PriceBadge } from "@/components/kaasu/PriceBadge";
import { PostComposerBar } from "@/components/kaasu/PostComposerBar";
import { LazyStockChart as StockChart } from "@/components/kaasu/LazyStockChart";
import { JoinButton, NewsWidget } from "@/components/kaasu/Widgets";
import { bothSidesFor } from "@/data/both-sides";
import { communityBySlug } from "@/data/communities";
import { instrumentById } from "@/data/instruments";
import { fmtInstrument, unitSuffix } from "@/lib/format";
import { instrumentKey } from "@/lib/quote-map";
import { useQuotes } from "@/lib/quotes";
import { useKaasu } from "@/lib/store";

export const Route = createFileRoute("/markets/$id")({
  head: ({ params }) => ({ meta: [{ title: `${params.id.toUpperCase()} — Kaasu` }] }),
  component: Instrument,
});

function Instrument() {
  const { id } = Route.useParams();
  const base = instrumentById(id);
  const { instrument } = useQuotes();
  const { posts } = useKaasu();
  const i = base && instrument(base);
  if (!i) return <NotFoundPanel what="Instrument" />;

  const community = communityBySlug(i.community);
  const mine = posts.filter((p) => p.instruments.includes(i.id));
  const bs = bothSidesFor(i.id);
  const currency = i.unit?.startsWith("$")
    ? "$"
    : i.id === "usdinr" || i.id === "eurinr"
      ? "₹"
      : "";

  const rail = (
    <>
      {community && (
        <section className="panel p-4">
          <div className="flex items-center gap-3">
            <CommunityIcon slug={community.slug} className="size-9 rounded-lg" />
            <div className="min-w-0 flex-1">
              <Link
                to="/community/$slug"
                params={{ slug: community.slug }}
                className="block truncate font-display text-sm font-semibold hover:underline"
              >
                {community.name}
              </Link>
              <div className="text-[11px] text-muted-foreground">Related community</div>
            </div>
            <JoinButton slug={community.slug} />
          </div>
        </section>
      )}
      {bs && <BothSidesPanel data={bs} compact />}
      <NewsWidget filter={(n) => n.instruments.includes(i.id)} />
    </>
  );

  return (
    <AppLayout right={rail}>
      <Link
        to="/markets"
        search={{ view: undefined }}
        className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Markets
      </Link>
      <header className="panel p-4 sm:p-5">
        <h1 className="font-display text-xl font-bold sm:text-2xl">{i.name}</h1>
        <div className="num text-xs text-muted-foreground">
          {i.symbol} · {i.region}
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-2">
          <div>
            <div className="num text-2xl font-semibold">
              {fmtInstrument(i)}
              <span className="text-sm text-muted-foreground">{unitSuffix(i.unit)}</span>
            </div>
            <Change pct={i.changePct} icon />
          </div>
          <PriceBadge live={i.live} />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{i.description}</p>
      </header>
      <section className="panel mt-4 p-4">
        <StockChart
          id={i.id}
          price={i.price}
          currency={currency}
          quoteKey={i.live ? instrumentKey(i.id) : undefined}
        />
      </section>
      <div className="mt-4">
        <LiveHeadlines
          newsKey={`i:${i.id}`}
          title={`Latest headlines: ${i.name}`}
          context={{ instruments: [i.id], community: i.community }}
        />
      </div>
      <h2 className="mb-3 mt-6 font-display text-lg font-semibold">Discussions about {i.name}</h2>
      <PostComposerBar
        base={{ instruments: [i.id], community: i.community }}
        placeholder={`Start a discussion about ${i.name}…`}
      />
      <div className="mt-3">
        <DiscussionFeed
          posts={mine}
          more={{ instrument: i.id }}
          empty={`No discussions about ${i.name} yet. Start one above.`}
        />
      </div>
    </AppLayout>
  );
}
