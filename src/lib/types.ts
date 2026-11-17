// Domain types. Shapes mirror the future database tables (users, companies, instruments,
// communities, posts, comments, votes, bookmarks, follows, news, theses, notifications).

export const FLAIRS = [
  "Discussion",
  "Question",
  "News",
  "Analysis",
  "Bullish",
  "Bearish",
  "Educational",
  "Meme",
  "Market Update",
] as const;
export type Flair = (typeof FLAIRS)[number];

export type BadgeName =
  "Active Contributor" | "Research Contributor" | "Community Moderator" | "Helpful Explainer";

export interface Disclosure {
  text: string;
  /** Kaasu never verifies credentials in this prototype; kept explicit for the UI. */
  verified: boolean;
}

export interface User {
  username: string;
  displayName: string;
  hue: number;
  bio: string;
  interests: string[];
  followers: number;
  following: number;
  joined: string;
  badges: BadgeName[];
  disclosures: Disclosure[];
  communities: string[];
}

export type CommunityIcon =
  | "flag"
  | "candles"
  | "search"
  | "globe"
  | "landmark"
  | "cpu"
  | "rocket"
  | "gem"
  | "scale"
  | "bitcoin"
  | "repeat"
  | "graduation"
  | "book"
  | "activity";

export interface Community {
  slug: string;
  name: string;
  handle: string;
  icon: CommunityIcon;
  hue: number;
  description: string;
  members: number;
  category: "Equities" | "Markets" | "Macro" | "Learning" | "Alternative";
  rules: string[];
  moderators: string[];
}

export interface Company {
  symbol: string;
  name: string;
  exchange: "NSE";
  sector: string;
  hue: number;
  price: number;
  changePct: number;
  marketCap: string;
  pe: number;
  pb: number;
  eps: number;
  revenue: string;
  netProfit: string;
  divYield: number;
  high52: number;
  low52: number;
  description: string;
  community: string;
  quarterly: { quarter: string; revenue: number; profit: number }[];
}

export type InstrumentKind = "index" | "commodity" | "forex" | "crypto" | "bond";

export interface Instrument {
  id: string;
  symbol: string;
  name: string;
  kind: InstrumentKind;
  region: "India" | "Global";
  price: number;
  changePct: number;
  unit?: string | undefined;
  community: string;
  tag: string;
  description: string;
}

export interface ResearchBody {
  thesis: string;
  evidence: string;
  assumptions: string;
  risks: string;
  metrics: { label: string; value: string }[];
  sources: string;
  horizon: string;
}

export interface Post {
  id: string;
  author: string;
  community: string;
  flair: Flair;
  title: string;
  body: string;
  tags: string[];
  companies: string[];
  instruments: string[];
  votes: number;
  saves: number;
  createdAt: number;
  newsId?: string | undefined;
  research?: ResearchBody | undefined;
  image?: string | undefined;
  link?: string | undefined;
  /** true when created by a real (non-seeded) user rather than the fictional demo content */
  /** moderators closed the thread to new comments */
  locked?: boolean | undefined;
  /** the comment the author or a moderator pinned to the top of the thread */
  pinnedCommentId?: string | undefined;
  prediction?: Prediction | undefined;
  /** the author is a verified contributor (the note says on what basis) */
  verified?: string | undefined;
  /** epoch ms of the author's last edit */
  editedAt?: number | undefined;
  local?: boolean | undefined;
}

export interface Comment {
  id: string;
  postId: string;
  parentId: string | null;
  author: string;
  body: string;
  votes: number;
  createdAt: number;
  /** removed by a moderator or its author; the body is a placeholder */
  removed?: boolean | undefined;
  verified?: string | undefined;
  editedAt?: number | undefined;
  local?: boolean | undefined;
}

export type NewsCategory =
  | "Indian Markets"
  | "Global Markets"
  | "Corporate News"
  | "Economy"
  | "Banking"
  | "Commodities"
  | "Technology"
  | "IPOs"
  | "Regulation"
  | "Cryptocurrency";

export interface NewsItem {
  id: string;
  headline: string;
  publisher: string;
  createdAt: number;
  category: NewsCategory;
  summary: string;
  body: string[];
  companies: string[];
  instruments: string[];
  communities: string[];
  market: string;
}

export interface BothSides {
  topic: string;
  ref: { type: "company" | "instrument"; id: string };
  bull: { point: string; detail: string }[];
  bear: { point: string; detail: string }[];
  assumptions: string[];
  sources: string[];
}

export interface DemoNotification {
  id: string;
  kind:
    | "reply"
    | "comment"
    | "upvote"
    | "company"
    | "community"
    | "research"
    | "follow"
    | "moderation"
    | "system"
    | "mention"
    | "alert";
  text: string;
  createdAt: number;
  to: { kind: "discussion" | "stock" | "community" | "profile"; id: string };
}

/** A dated price call attached to a post: "<symbol> will be above/below <target> by <dueDate>". */
export interface Prediction {
  symbol: string;
  direction: "above" | "below";
  target: number;
  /** YYYY-MM-DD */
  dueDate: string;
  priceAtCall: number | null;
  outcome: "pending" | "hit" | "miss";
  resolvedPrice: number | null;
}
