import type { Comment, Flair, Post } from "./types";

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
}

export interface Bootstrap {
  me: Me;
  /** `votes` and `saves` exclude the current user's own vote/save; the client adds those. */
  posts: Post[];
  comments: Comment[];
  mine: MyState;
}
