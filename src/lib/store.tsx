import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { DEFAULT_JOINED } from "@/data/communities";
import { seedComments } from "@/data/comments";
import { seedPosts } from "@/data/posts";
import type { Comment, Flair, Post, ResearchBody } from "@/lib/types";

/*
 * Prototype state. Everything persists to localStorage on this device only.
 * Each slice maps 1:1 to a future table (votes, bookmarks, follows, posts, comments, drafts)
 * so it can be swapped for a real backend without touching components.
 */

export interface DemoUser {
  username: string;
  displayName: string;
}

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

interface PersistedState {
  user: DemoUser | null;
  postVotes: Record<string, 1 | -1>;
  commentVotes: Record<string, 1 | -1>;
  bookmarks: string[];
  joined: string[];
  followedCompanies: string[];
  followedUsers: string[];
  userPosts: Post[];
  userComments: Comment[];
  drafts: Draft[];
  readNotifications: string[];
  reports: { targetId: string; reason: string; at: number }[];
  waitlist: string[];
  hidden: string[];
}

const DEFAULT_STATE: PersistedState = {
  user: null,
  postVotes: {},
  commentVotes: {},
  bookmarks: [],
  joined: DEFAULT_JOINED,
  followedCompanies: [],
  followedUsers: [],
  userPosts: [],
  userComments: [],
  drafts: [],
  readNotifications: [],
  reports: [],
  waitlist: [],
  hidden: [],
};

const STORAGE_KEY = "kaasu-demo-v1";
export const GUEST: DemoUser = { username: "DemoGuest", displayName: "Demo Guest" };

export interface ComposerPrefill {
  mode?: "quick" | "analysis" | undefined;
  community?: string | undefined;
  companies?: string[] | undefined;
  instruments?: string[] | undefined;
  flair?: Flair | undefined;
  title?: string | undefined;
  body?: string | undefined;
  newsId?: string | undefined;
  link?: string | undefined;
  draftId?: string | undefined;
}

export interface NewPostInput {
  title: string;
  body: string;
  community: string;
  flair: Flair;
  companies: string[];
  instruments: string[];
  tags: string[];
  newsId?: string | undefined;
  research?: ResearchBody | undefined;
  image?: string | undefined;
  link?: string | undefined;
}

const seedCommentCounts = seedComments.reduce<Record<string, number>>((acc, c) => {
  acc[c.postId] = (acc[c.postId] ?? 0) + 1;
  return acc;
}, {});

const uid = (p: string) =>
  `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function toggle(list: string[], v: string) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function useKaasuValue() {
  const [state, setState] = useState<PersistedState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [composer, setComposer] = useState<{ open: boolean; prefill: ComposerPrefill }>({
    open: false,
    prefill: {},
  });
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setState({ ...DEFAULT_STATE, ...(JSON.parse(raw) as Partial<PersistedState>) });
    } catch {
      /* corrupted demo state — start fresh */
    }
    setHydrated(true);
  }, []);

  // Persist only once the stored state has been applied; otherwise the first render's defaults
  // would overwrite what was saved (and React StrictMode's double effect run would lose it).
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full (e.g. large images) — keep in memory */
    }
  }, [state, hydrated]);

  const me = state.user ?? GUEST;

  const posts = useMemo(
    () => [...state.userPosts, ...seedPosts].filter((p) => !state.hidden.includes(p.id)),
    [state.userPosts, state.hidden],
  );

  const score = useCallback((p: Post) => p.votes + (state.postVotes[p.id] ?? 0), [state.postVotes]);

  const commentCount = useCallback(
    (postId: string) =>
      (seedCommentCounts[postId] ?? 0) +
      state.userComments.filter((c) => c.postId === postId).length,
    [state.userComments],
  );

  const commentsFor = useCallback(
    (postId: string) => [
      ...seedComments.filter((c) => c.postId === postId),
      ...state.userComments.filter((c) => c.postId === postId),
    ],
    [state.userComments],
  );

  const allComments = useMemo(() => [...seedComments, ...state.userComments], [state.userComments]);

  const actions = useMemo(
    () => ({
      votePost: (id: string, dir: 1 | -1) =>
        setState((s) => {
          const cur = s.postVotes[id];
          const next = { ...s.postVotes };
          if (cur === dir) delete next[id];
          else next[id] = dir;
          return { ...s, postVotes: next };
        }),
      voteComment: (id: string, dir: 1 | -1) =>
        setState((s) => {
          const cur = s.commentVotes[id];
          const next = { ...s.commentVotes };
          if (cur === dir) delete next[id];
          else next[id] = dir;
          return { ...s, commentVotes: next };
        }),
      toggleBookmark: (id: string) =>
        setState((s) => ({ ...s, bookmarks: toggle(s.bookmarks, id) })),
      toggleJoin: (slug: string) => setState((s) => ({ ...s, joined: toggle(s.joined, slug) })),
      toggleFollowCompany: (sym: string) =>
        setState((s) => ({ ...s, followedCompanies: toggle(s.followedCompanies, sym) })),
      toggleFollowUser: (u: string) =>
        setState((s) => ({ ...s, followedUsers: toggle(s.followedUsers, u) })),
      addPost: (input: NewPostInput): Post => {
        const post: Post = {
          id: uid("u"),
          author: me.username,
          votes: 1,
          saves: 0,
          createdAt: Date.now(),
          local: true,
          ...input,
        };
        setState((s) => ({
          ...s,
          userPosts: [post, ...s.userPosts],
          postVotes: { ...s.postVotes },
        }));
        return post;
      },
      addComment: (postId: string, parentId: string | null, body: string): Comment => {
        const c: Comment = {
          id: uid("uc"),
          postId,
          parentId,
          author: me.username,
          body,
          votes: 1,
          createdAt: Date.now(),
          local: true,
        };
        setState((s) => ({ ...s, userComments: [...s.userComments, c] }));
        return c;
      },
      saveDraft: (d: Omit<Draft, "id" | "savedAt"> & { id?: string | undefined }) =>
        setState((s) => {
          const id = d.id ?? uid("d");
          const draft: Draft = { ...d, id, savedAt: Date.now() };
          return { ...s, drafts: [draft, ...s.drafts.filter((x) => x.id !== id)] };
        }),
      deleteDraft: (id: string) =>
        setState((s) => ({ ...s, drafts: s.drafts.filter((d) => d.id !== id) })),
      markNotificationsRead: (ids: string[]) =>
        setState((s) => ({
          ...s,
          readNotifications: Array.from(new Set([...s.readNotifications, ...ids])),
        })),
      report: (targetId: string, reason: string) =>
        setState((s) => ({ ...s, reports: [...s.reports, { targetId, reason, at: Date.now() }] })),
      hidePost: (id: string) => setState((s) => ({ ...s, hidden: [...s.hidden, id] })),
      joinWaitlist: (plan: string) =>
        setState((s) => ({ ...s, waitlist: Array.from(new Set([...s.waitlist, plan])) })),
      signIn: (u: DemoUser) =>
        setState((s) => ({
          ...s,
          user: u,
          // Re-attribute guest activity to the chosen demo name.
          userPosts: s.userPosts.map((p) =>
            p.author === GUEST.username ? { ...p, author: u.username } : p,
          ),
          userComments: s.userComments.map((c) =>
            c.author === GUEST.username ? { ...c, author: u.username } : c,
          ),
        })),
      signOut: () => setState((s) => ({ ...s, user: null })),
      resetDemo: () => setState(DEFAULT_STATE),
      openComposer: (prefill: ComposerPrefill = {}) => setComposer({ open: true, prefill }),
      closeComposer: () => setComposer((c) => ({ ...c, open: false })),
      setSearchOpen,
    }),
    [me.username],
  );

  return {
    state,
    hydrated,
    me,
    isSignedIn: !!state.user,
    posts,
    score,
    commentCount,
    commentsFor,
    allComments,
    composer,
    searchOpen,
    ...actions,
  };
}

export type KaasuStore = ReturnType<typeof useKaasuValue>;
const Ctx = createContext<KaasuStore | null>(null);

export function KaasuProvider({ children }: { children: ReactNode }) {
  const value = useKaasuValue();
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useKaasu() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useKaasu must be used inside KaasuProvider");
  return v;
}
