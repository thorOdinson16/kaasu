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
  deleteOwnContent,
  pinCommentFn,
  editComment,
  editPost,
  fileReport,
  getComments,
  getMorePosts,
  hidePost as hidePostFn,
  joinPlanWaitlist,
  moderateContent,
  readNotifications,
  removeDraft,
  resetMyData,
  setBlockState,
  signInAs,
  signInEmail,
  signOutDemo,
  signUpEmail,
  toggleBookmark as toggleBookmarkFn,
  toggleFollowCompany as toggleFollowCompanyFn,
  toggleFollowUser as toggleFollowUserFn,
  toggleJoin as toggleJoinFn,
  upsertDraft,
} from "@/lib/api.functions";
import type { Bootstrap, Draft, Me, MyState } from "@/lib/api-types";
import { track } from "@/lib/analytics";
import type { Comment, DemoNotification, Flair, Post, ResearchBody } from "@/lib/types";

/*
 * App state. The server (Postgres) is the source of truth: the root route loads a Bootstrap
 * snapshot, this store applies changes optimistically and sends each one to a server function.
 * If a write fails we tell the user and reload the snapshot. The snapshot is also refreshed
 * every minute (and when the tab regains focus) while no writes are in flight.
 */

export type { Draft };

export interface DemoUser {
  username: string;
  displayName: string;
}

type State = MyState & {
  me: Me;
  posts: Post[];
  comments: Comment[];
  commentCounts: Record<string, number>;
  notifications: DemoNotification[];
  hasMorePosts: boolean;
  /** server clock from the snapshot, so ranking renders the same order on server and browser */
  now: number;
};

const fromBootstrap = (b: Bootstrap): State => ({
  ...b.mine,
  me: b.me,
  posts: b.posts,
  comments: [],
  commentCounts: b.commentCounts,
  notifications: b.notifications,
  hasMorePosts: b.hasMorePosts,
  now: b.now,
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
  prediction?:
    { symbol: string; direction: "above" | "below"; target: number; dueDate: string } | undefined;
}

/** What "show more" should fetch beyond the loaded posts. */
export interface MoreFilter {
  community?: string;
  company?: string;
  instrument?: string;
  author?: string;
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

const REFRESH_MS = 60_000;

function useKaasuValue(initial: Bootstrap) {
  const router = useRouter();
  const [state, setState] = useState<State>(() => fromBootstrap(initial));
  const [composer, setComposer] = useState<{ open: boolean; prefill: ComposerPrefill }>({
    open: false,
    prefill: {},
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const pending = useRef(0);

  // A fresh snapshot (after sign-in, reset or a refresh) replaces local state.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setState(fromBootstrap(initial));
  }, [initial]);

  /** Fire a write; on failure say why and reload the server's version of the truth. */
  const run = useCallback(
    (write: Promise<unknown>) => {
      pending.current++;
      write
        .catch((e: unknown) => {
          toast.error("Couldn't save that change", {
            description: e instanceof Error && e.message ? e.message : "Reloaded the latest.",
          });
          void router.invalidate();
        })
        .finally(() => {
          pending.current--;
        });
    },
    [router],
  );

  // Keep fresh: other people's posts, replies and notifications arrive without a manual reload.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible" && pending.current === 0) void router.invalidate();
    };
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  const me = state.me;
  const user: DemoUser | null = me.isGuest
    ? null
    : { username: me.username, displayName: me.displayName };

  const posts = useMemo(
    () => state.posts.filter((p) => !state.hidden.includes(p.id)),
    [state.posts, state.hidden],
  );

  const score = useCallback((p: Post) => p.votes + (state.postVotes[p.id] ?? 0), [state.postVotes]);

  const commentCount = useCallback(
    (postId: string) => state.commentCounts[postId] ?? 0,
    [state.commentCounts],
  );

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
        const { prediction, ...rest } = input;
        const post: Post = {
          id: uid("u"),
          author: me.username,
          votes: 1,
          saves: 0,
          createdAt: Date.now(),
          local: true,
          ...rest,
          ...(prediction
            ? {
                prediction: {
                  ...prediction,
                  priceAtCall: null,
                  outcome: "pending",
                  resolvedPrice: null,
                },
              }
            : {}),
        };
        setState((s) => ({ ...s, posts: [post, ...s.posts] }));
        run(createPost({ data: { ...input, id: post.id } }));
        track("post_created", { community: input.community, research: !!input.research });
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
        setState((s) => ({
          ...s,
          comments: [...s.comments, c],
          commentCounts: { ...s.commentCounts, [postId]: (s.commentCounts[postId] ?? 0) + 1 },
        }));
        run(createComment({ data: { id: c.id, postId, parentId, body } }));
        track("comment_created", { reply: parentId !== null });
        return c;
      },
      /** Fetches a discussion's thread (once per visit) and merges it into the store. */
      loadComments: async (postId: string) => {
        const fetched = await getComments({ data: { postId } });
        setState((s) => {
          const ids = new Set(fetched.map((c) => c.id));
          // Keep comments written here that the fetch raced past.
          const mineNew = s.comments.filter(
            (c) => c.postId === postId && !ids.has(c.id) && c.local,
          );
          return {
            ...s,
            comments: [...s.comments.filter((c) => c.postId !== postId), ...fetched, ...mineNew],
            commentCounts: { ...s.commentCounts, [postId]: fetched.length + mineNew.length },
          };
        });
      },
      /** Older posts beyond the loaded window, optionally for one community, company or author. */
      loadMorePosts: async (filter: MoreFilter = {}) => {
        const oldest = Math.min(...state.posts.map((p) => p.createdAt), Date.now());
        const more = await getMorePosts({ data: { before: oldest, ...filter } });
        setState((s) => {
          const have = new Set(s.posts.map((p) => p.id));
          return {
            ...s,
            posts: [...s.posts, ...more.posts.filter((p) => !have.has(p.id))],
            hasMorePosts: filter && Object.keys(filter).length ? s.hasMorePosts : more.hasMore,
          };
        });
        return more;
      },
      editPost: async (id: string, input: { title: string; body: string; tags: string[] }) => {
        await editPost({ data: { id, ...input } });
        setState((s) => ({
          ...s,
          posts: s.posts.map((p) => (p.id === id ? { ...p, ...input, editedAt: Date.now() } : p)),
        }));
      },
      editComment: async (id: string, body: string) => {
        await editComment({ data: { id, body } });
        setState((s) => ({
          ...s,
          comments: s.comments.map((c) => (c.id === id ? { ...c, body, editedAt: Date.now() } : c)),
        }));
      },
      deleteOwn: async (kind: "post" | "comment", id: string) => {
        await deleteOwnContent({ data: { kind, id } });
        setState((s) =>
          kind === "post"
            ? { ...s, posts: s.posts.filter((p) => p.id !== id) }
            : {
                ...s,
                comments: s.comments.map((c) =>
                  c.id === id ? { ...c, body: "[removed]", removed: true } : c,
                ),
              },
        );
      },
      pinComment: async (postId: string, commentId: string | null) => {
        await pinCommentFn({ data: { postId, commentId } });
        setState((s) => ({
          ...s,
          posts: s.posts.map((p) => {
            if (p.id !== postId) return p;
            const { pinnedCommentId: _old, ...rest } = p;
            return commentId ? { ...rest, pinnedCommentId: commentId } : rest;
          }),
        }));
      },
      moderate: async (
        kind: "post" | "comment",
        id: string,
        action: "remove" | "restore" | "lock" | "unlock" | "dismiss",
      ) => {
        await moderateContent({ data: { kind, id, action, note: null } });
        await router.invalidate();
      },
      setBlock: async (username: string, kind: "block" | "mute" | "none") => {
        await setBlockState({ data: { username, kind } });
        await router.invalidate();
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
        track("signed_in");
        await router.invalidate();
      },
      /** Real accounts: creates the account; a confirmation email is sent, nobody is signed in yet. */
      signUp: async (username: string, email: string, password: string) => {
        await signUpEmail({ data: { username, email, password } });
        track("signed_up");
      },
      /** Log in with an email address or a username. */
      signInWithEmail: async (identifier: string, password: string) => {
        await signInEmail({ data: { identifier, password } });
        track("signed_in");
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
      refresh: () => router.invalidate(),
      openComposer: (prefill: ComposerPrefill = {}) => setComposer({ open: true, prefill }),
      closeComposer: () => setComposer((c) => ({ ...c, open: false })),
      setSearchOpen,
    }),
    // loadMorePosts reads state.posts, so it must see the latest list
    [me.username, run, router, state.posts],
  );

  return {
    state: { ...state, user },
    hydrated: true,
    /** "supabase" when real email accounts are on; "local" for the demo name picker */
    authMode: initial.authMode ?? ("local" as "local" | "supabase"),
    me: {
      username: me.username,
      displayName: me.displayName,
      isModerator: me.isModerator,
      banned: !!me.banned,
    },
    isSignedIn: !me.isGuest,
    posts,
    score,
    commentCount,
    commentsFor,
    allComments: state.comments,
    notifications: state.notifications,
    hasMorePosts: state.hasMorePosts,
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
