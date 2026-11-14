/** Fixed reference so seed content keeps stable relative ages between server and client renders. */
export const SEED_NOW = Date.UTC(2026, 10, 14, 8, 0, 0);
export const hoursAgo = (h: number) => SEED_NOW - h * 3_600_000;

export function timeAgo(ts: number, now = Date.now()): string {
  // Seed content is anchored to SEED_NOW; local content to the real clock.
  const ref = ts <= SEED_NOW ? SEED_NOW : now;
  const s = Math.max(0, Math.floor((ref - ts) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  return `${mo}mo ago`;
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}
