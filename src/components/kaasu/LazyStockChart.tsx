import { lazy, Suspense, type ComponentProps } from "react";

// The charting library is large, so it loads only on pages that actually show a full chart.
const Chart = lazy(() => import("./StockChart").then((m) => ({ default: m.StockChart })));

export function LazyStockChart(props: ComponentProps<typeof Chart>) {
  return (
    <Suspense
      fallback={
        <div className="panel h-[28rem] animate-pulse" role="status" aria-label="Loading chart" />
      }
    >
      <Chart {...props} />
    </Suspense>
  );
}
