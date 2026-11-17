import type { Comment, DemoNotification, Flair, Post } from "./types";

export interface Draft {
  id: string;
  savedAt: number;
  mode: "quick" | "analysis";
  title: string;
  body: string;
  community: string;
  flair: Flair;
  companies: string[];
}

export interface Me {
  id: string;
  username: string;
  displayName: string;
  /** anonymous visitor who hasn't picked a name yet */
  isGuest: boolean;
  isModerator: boolean;
  /** suspended accounts can read but not write */
  banned?: boolean;
}

/** Everything the signed-in (or guest) user has done: votes, saves, follows, drafts… */
export interface MyState {
  postVotes: Record<string, 1 | -1>;
  commentVotes: Record<string, 1 | -1>;
  bookmarks: string[];
  joined: string[];
  followedCompanies: string[];
  followedUsers: string[];
  drafts: Draft[];
  readNotifications: string[];
  hidden: string[];
  waitlist: string[];
  /** people I blocked or muted, by username */
  blocked: Record<string, "block" | "mute">;
}

/** One reported item in the moderation queue, with every open report on it rolled up. */
export interface QueueItem {
  kind: "post" | "comment";
  id: string;
  /** the discussion to open: the post itself, or the comment's post */
  postId: string;
  author: string;
  title: string | null;
  excerpt: string;
  reports: number;
  reasons: string[];
  firstReportedAt: number;
  removed: boolean;
  locked: boolean;
}

export interface AuditEntry {
  id: number;
  actor: string | null;
  action: string;
  targetKind: string;
  targetId: string;
  detail: Record<string, string | number | boolean | null>;
  createdAt: number;
}

export interface Bootstrap {
  me: Me;
  /** `votes` and `saves` exclude the current user's own vote/save; the client adds those. */
  posts: Post[];
  /** whether older posts exist beyond the loaded window */
  hasMorePosts: boolean;
  /** comment totals for the loaded posts; threads are fetched when opened */
  commentCounts: Record<string, number>;
  notifications: DemoNotification[];
  mine: MyState;
  /** server time when the snapshot was taken */
  now: number;
  /** how people sign in on this deployment: the local demo picker or real email accounts */
  authMode?: "local" | "supabase" | undefined;
}

export interface Profile {
  username: string;
  displayName: string;
  bio: string;
  interests: string[];
  disclosures: { text: string; verified: boolean }[];
  joinedAt: number;
  isSeed: boolean;
  isGuest: boolean;
  hasAvatar: boolean;
  followers: number;
  following: number;
  posts: number;
  comments: number;
  verifiedNote: string | null;
  /** upvotes received on posts and comments, and the level it maps to */
  reputation: number;
  level: "Newcomer" | "Contributor" | "Trusted" | "Expert";
  predictions: { hit: number; miss: number; pending: number };
  /** how the current user treats this person */
  relationship: "none" | "block" | "mute";
}

export interface Settings {
  displayName: string;
  bio: string;
  interests: string[];
  disclosures: { text: string; verified: boolean }[];
  hasAvatar: boolean;
  notify: Record<string, boolean>;
  blocked: { username: string; kind: "block" | "mute" }[];
}

export interface SearchResults {
  posts: Post[];
  users: { username: string; displayName: string; isSeed: boolean }[];
}

export interface MorePosts {
  posts: Post[];
  hasMore: boolean;
}
