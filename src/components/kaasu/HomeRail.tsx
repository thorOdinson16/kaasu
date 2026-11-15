import {
  MarketPulseWidget,
  NewsWidget,
  PopularCommunitiesWidget,
  TrendingDiscussionsWidget,
  TrendingStocksWidget,
} from "./Widgets";

export function HomeRail() {
  return (
    <>
      <TrendingStocksWidget />
      <TrendingDiscussionsWidget />
      <NewsWidget />
      <PopularCommunitiesWidget />
      <MarketPulseWidget />
    </>
  );
}
