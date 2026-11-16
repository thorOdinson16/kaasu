/*
 * Product analytics hook. Kaasu ships with no analytics vendor: `track` does nothing unless one is
 * plugged in, and it always respects Do Not Track. To connect a vendor, define
 * `window.kaasuAnalytics = { track(event, props) { ... } }` (for example in a script added to the
 * root route) or call the vendor here. Never send post or comment text, only event names and
 * coarse properties. Add a consent choice before enabling anything that sets cookies, and list it
 * in the privacy policy.
 */

export type AnalyticsEvent =
  | "signed_in"
  | "signed_up"
  | "post_created"
  | "comment_created"
  | "search_used"
  | "company_followed"
  | "community_joined"
  | "report_filed";

declare global {
  interface Window {
    kaasuAnalytics?: {
      track: (event: string, props?: Record<string, string | number | boolean>) => void;
    };
  }
}

export function track(event: AnalyticsEvent, props?: Record<string, string | number | boolean>) {
  if (typeof window === "undefined") return;
  if (navigator.doNotTrack === "1") return;
  try {
    window.kaasuAnalytics?.track(event, props);
  } catch {
    /* analytics must never break the app */
  }
}
