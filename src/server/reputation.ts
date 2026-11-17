export type Level = "Newcomer" | "Contributor" | "Trusted" | "Expert";

/** Reputation is upvotes received from other people on your posts and comments (never below 0). */
export function levelFor(reputation: number): Level {
  if (reputation >= 500) return "Expert";
  if (reputation >= 100) return "Trusted";
  if (reputation >= 25) return "Contributor";
  return "Newcomer";
}
