import { useRouter } from "@tanstack/react-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import {
  castVote,
  createComment,
  createPost,
  fileReport,
  hidePost as hidePostFn,
  joinPlanWaitlist,
  readNotifications,
  removeDraft,
  resetMyData,
  signInAs,
  signOutDemo,
  toggleBookmark as toggleBookmarkFn,
  toggleFollowCompany as toggleFollowCompanyFn,
  toggleFollowUser as toggleFollowUserFn,
  toggleJoin as toggleJoinFn,
  upsertDraft,
} from "@/lib/api.functions";
import type { Bootstrap, Draft, Me, MyState } from "@/lib/api-types";
import type { Comment, Flair, Post, ResearchBody } from "@/lib/types";

/*
 * App state. The server (Postgres) is the source of truth: the root route loads a Bootstrap
 * snapshot, this store applies changes optimistically and sends each one to a server function.
 * If a write fails we tell the user and reload the snapshot.
 */

export type { Draft };

export interface DemoUser {
  username: string;
  displayName: string;
}

type State = MyState & { me: Me; posts: Post[]; comments: Comment[] };

const fromBootstrap = (b: Bootstrap): State => ({
  ...b.mine,
  me: b.me,
  posts: b.posts,
  comments: b.comments,
});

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

const uid = (p: string) =>
  `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function toggle(list: string[], v: string) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function flip(map: Record<string, 1 | -1>, id: string, dir: 1 | -1) {
  const next = { ...map };
  if (next[id] === dir) delete next[id];
  else next[id] = dir;
  return next;
}

function useKaasuValue(initial: Bootstrap) {
  const router = useRouter();
  const [state, setState] = useState<State>(() => fromBootstrap(initial));
  const [composer, setComposer] = useState<{ open: boolean; prefill: ComposerPrefill }>({
    open: false,
    prefill: {},
  });
  const [searchOpen, setSearchOpen] = useState(false);

  // A fresh snapshot (after sign-in, reset or an explicit reload) replaces local state.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setState(fromBootstrap(initial));
  }, [initial]);

  /** Fire a write; on failure say so and reload the server's version of the truth. */
  const run = useCallback(
    (write: Promise<unknown>) => {
      write.catch(() => {
        toast.error("Couldn't save that change", {
          description: "Reloaded the latest from the server.",
        });
        void router.invalidate();
      });
    },
    [router],
  );

  const me = state.me;
  const user: DemoUser | null = me.isGuest
    ? null
    : { username: me.username, displayName: me.displayName };

  const posts = useMemo(
    () => state.posts.filter((p) => !state.hidden.includes(p.id)),
    [state.posts, state.hidden],
  );

  const score = useCallback((p: Post) => p.votes + (state.postVotes[p.id] ?? 0), [state.postVotes]);

  const commentCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of state.comments) m[c.postId] = (m[c.postId] ?? 0) + 1;
    return m;
  }, [state.comments]);
  const commentCount = useCallback((postId: string) => commentCounts[postId] ?? 0, [commentCounts]);

  const commentsFor = useCallback(
    (postId: string) => state.comments.filter((c) => c.postId === postId),
    [state.comments],
  );

  const actions = useMemo(
    () => ({
      votePost: (id: string, dir: 1 | -1) => {
        setState((s) => ({ ...s, postVotes: flip(s.postVotes, id, dir) }));
        run(castVote({ data: { kind: "post", id, dir } }));
      },
      voteComment: (id: string, dir: 1 | -1) => {
        setState((s) => ({ ...s, commentVotes: flip(s.commentVotes, id, dir) }));
        run(castVote({ data: { kind: "comment", id, dir } }));
      },
      toggleBookmark: (id: string) => {
        setState((s) => ({ ...s, bookmarks: toggle(s.bookmarks, id) }));
        run(toggleBookmarkFn({ data: { id } }));
      },
      toggleJoin: (slug: string) => {
        setState((s) => ({ ...s, joined: toggle(s.joined, slug) }));
        run(toggleJoinFn({ data: { slug } }));
      },
      toggleFollowCompany: (symbol: string) => {
        setState((s) => ({ ...s, followedCompanies: toggle(s.followedCompanies, symbol) }));
        run(toggleFollowCompanyFn({ data: { symbol } }));
      },
      toggleFollowUser: (username: string) => {
        setState((s) => ({ ...s, followedUsers: toggle(s.followedUsers, username) }));
        run(toggleFollowUserFn({ data: { username } }));
      },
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
        setState((s) => ({ ...s, posts: [post, ...s.posts] }));
        run(createPost({ data: { ...input, id: post.id } }));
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
        setState((s) => ({ ...s, comments: [...s.comments, c] }));
        run(createComment({ data: { id: c.id, postId, parentId, body } }));
        return c;
      },
      saveDraft: (d: Omit<Draft, "id" | "savedAt"> & { id?: string | undefined }) => {
        const id = d.id ?? uid("d");
        const draft: Draft = { ...d, id, savedAt: Date.now() };
        setState((s) => ({ ...s, drafts: [draft, ...s.drafts.filter((x) => x.id !== id)] }));
        run(upsertDraft({ data: draft }));
      },
      deleteDraft: (id: string) => {
        setState((s) => ({ ...s, drafts: s.drafts.filter((d) => d.id !== id) }));
        run(removeDraft({ data: { id } }));
      },
      markNotificationsRead: (ids: string[]) => {
        if (ids.length === 0) return;
        setState((s) => ({
          ...s,
          readNotifications: Array.from(new Set([...s.readNotifications, ...ids])),
        }));
        run(readNotifications({ data: { ids } }));
      },
      report: (targetId: string, reason: string) => run(fileReport({ data: { targetId, reason } })),
      hidePost: (id: string) => {
        setState((s) => ({ ...s, hidden: [...s.hidden, id] }));
        run(hidePostFn({ data: { id } }));
      },
      joinWaitlist: (plan: string) => {
        setState((s) => ({ ...s, waitlist: Array.from(new Set([...s.waitlist, plan])) }));
        run(joinPlanWaitlist({ data: { plan } }));
      },
      /** Picks a demo name. Rejects (with the server's message) if the name isn't allowed. */
      signIn: async (username: string) => {
        await signInAs({ data: { username } });
        await router.invalidate();
      },
      signOut: async () => {
        await signOutDemo();
        await router.invalidate();
      },
      resetDemo: async () => {
        await resetMyData();
        await router.invalidate();
      },
      openComposer: (prefill: ComposerPrefill = {}) => setComposer({ open: true, prefill }),
      closeComposer: () => setComposer((c) => ({ ...c, open: false })),
      setSearchOpen,
    }),
    [me.username, run, router],
  );

  return {
    state: { ...state, user },
    hydrated: true,
    me: { username: me.username, displayName: me.displayName },
    isSignedIn: !me.isGuest,
    posts,
    score,
    commentCount,
    commentsFor,
    allComments: state.comments,
    composer,
    searchOpen,
    ...actions,
  };
}

export type KaasuStore = ReturnType<typeof useKaasuValue>;
const Ctx = createContext<KaasuStore | null>(null);

export function KaasuProvider({ children, initial }: { children: ReactNode; initial: Bootstrap }) {
  const value = useKaasuValue(initial);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useKaasu() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useKaasu must be used inside KaasuProvider");
  return v;
}
