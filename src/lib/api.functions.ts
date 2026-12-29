import { createServerFn } from "@tanstack/react-start";

import * as actions from "@/server/actions.server";
import * as alerts from "@/server/alerts.server";
import { resolveDuePredictions } from "@/server/predictions.server";
import * as moderation from "@/server/moderation.server";
import * as social from "@/server/social.server";
import {
  authMode,
  currentUser,
  endSession,
  requireUser,
  startSession,
  viewerForPage,
} from "@/server/auth.server";
import * as supabaseAuth from "@/server/supabase-auth.server";
import { ActionError, guard } from "@/server/errors";
import * as V from "@/server/validate";

import type { Bootstrap } from "./api-types";

/*
 * Server functions: the app's whole backend API. Each is a thin wrapper that validates input,
 * resolves the cookie-session user and calls an action in src/server/actions.server.ts.
 */

export const getBootstrap = createServerFn({ method: "GET" }).handler((): Promise<Bootstrap> =>
  guard(async () => {
    const me = await viewerForPage();
    if (!me.isGuest) await alerts.checkAlerts(me);
    await resolveDuePredictions();
    return { ...(await actions.bootstrap(me)), authMode: authMode() };
  }),
);

export const castVote = createServerFn({ method: "POST" })
  .inputValidator(V.parseVote)
  .handler(({ data }) => guard(async () => actions.castVote(await requireUser(), data)));

export const toggleBookmark = createServerFn({ method: "POST" })
  .inputValidator(V.parseId)
  .handler(({ data }) => guard(async () => actions.toggleBookmark(await requireUser(), data)));

export const toggleJoin = createServerFn({ method: "POST" })
  .inputValidator(V.parseJoin)
  .handler(({ data }) => guard(async () => actions.toggleJoin(await requireUser(), data)));

export const toggleFollowCompany = createServerFn({ method: "POST" })
  .inputValidator(V.parseFollowCompany)
  .handler(({ data }) => guard(async () => actions.toggleFollowCompany(await requireUser(), data)));

export const toggleFollowUser = createServerFn({ method: "POST" })
  .inputValidator(V.parseUsername)
  .handler(({ data }) => guard(async () => actions.toggleFollowUser(await requireUser(), data)));

export const hidePost = createServerFn({ method: "POST" })
  .inputValidator(V.parseId)
  .handler(({ data }) => guard(async () => actions.hidePost(await requireUser(), data)));

export const createPost = createServerFn({ method: "POST" })
  .inputValidator(V.parseCreatePost)
  .handler(({ data }) => guard(async () => actions.createPost(await requireUser(), data)));

export const createComment = createServerFn({ method: "POST" })
  .inputValidator(V.parseCreateComment)
  .handler(({ data }) => guard(async () => actions.createComment(await requireUser(), data)));

export const upsertDraft = createServerFn({ method: "POST" })
  .inputValidator(V.parseDraft)
  .handler(({ data }) => guard(async () => actions.upsertDraft(await requireUser(), data)));

export const removeDraft = createServerFn({ method: "POST" })
  .inputValidator(V.parseId)
  .handler(({ data }) => guard(async () => actions.removeDraft(await requireUser(), data)));

export const readNotifications = createServerFn({ method: "POST" })
  .inputValidator(V.parseIds)
  .handler(({ data }) => guard(async () => actions.readNotifications(await requireUser(), data)));

export const fileReport = createServerFn({ method: "POST" })
  .inputValidator(V.parseReport)
  .handler(({ data }) => guard(async () => actions.fileReport(await requireUser(), data)));

export const joinPlanWaitlist = createServerFn({ method: "POST" })
  .inputValidator(V.parseWaitlist)
  .handler(({ data }) => guard(async () => actions.joinPlanWaitlist(await requireUser(), data)));

// ── demo identity (local mode only; Supabase mode uses real accounts) ──────────────────────
export const signInAs = createServerFn({ method: "POST" })
  .inputValidator(V.parseSignIn)
  .handler(({ data }) =>
    guard(async () => {
      const outcome = await actions.signIn(await requireUser(), data);
      if (outcome.kind === "switch") {
        await endSession();
        await startSession(outcome.userId);
      }
    }),
  );

const needSupabase = () => {
  if (authMode() !== "supabase") throw new ActionError("Email accounts are not enabled here.", 501);
};

export const signUpEmail = createServerFn({ method: "POST" })
  .inputValidator(V.parseSignUp)
  .handler(({ data }) =>
    guard(async () => {
      needSupabase();
      const me = await currentUser();
      return me?.isGuest ? supabaseAuth.upgradeGuest(data) : supabaseAuth.signUp(data);
    }),
  );

export const signInEmail = createServerFn({ method: "POST" })
  .inputValidator(V.parseLogin)
  .handler(({ data }) =>
    guard(async () => {
      needSupabase();
      await supabaseAuth.signInWithEmail(data);
    }),
  );

export const signOutDemo = createServerFn({ method: "POST" }).handler(() =>
  guard(async () => endSession()),
);

/** Deletes the current user and everything they created, then starts over as a new guest. */
export const resetMyData = createServerFn({ method: "POST" }).handler(() =>
  guard(async () => {
    const me = await requireUser();
    await endSession();
    await actions.deleteUserData(me.id);
  }),
);

// ── moderation ───────────────────────────────────────────────────────────────────────────
export const getModerationQueue = createServerFn({ method: "GET" }).handler(() =>
  guard(async () => moderation.listQueue(await requireUser())),
);

export const getAuditLog = createServerFn({ method: "GET" }).handler(() =>
  guard(async () => moderation.listAudit(await requireUser())),
);

export const moderateContent = createServerFn({ method: "POST" })
  .inputValidator(V.parseModerate)
  .handler(({ data }) => guard(async () => moderation.moderate(await requireUser(), data)));

export const setUserBan = createServerFn({ method: "POST" })
  .inputValidator(V.parseBan)
  .handler(({ data }) => guard(async () => moderation.setBan(await requireUser(), data)));

// ── lazy reads and search ────────────────────────────────────────────────────────────────
export const getComments = createServerFn({ method: "GET" })
  .inputValidator(V.parsePostId)
  .handler(({ data }) => guard(async () => actions.getComments(await requireUser(), data)));

export const getUserComments = createServerFn({ method: "GET" })
  .inputValidator(V.parseUserParam)
  .handler(({ data }) => guard(async () => actions.getUserComments(await requireUser(), data)));

export const getMorePosts = createServerFn({ method: "POST" })
  .inputValidator(V.parseMorePosts)
  .handler(({ data }) => guard(async () => actions.morePosts(await requireUser(), data)));

export const searchContent = createServerFn({ method: "GET" })
  .inputValidator(V.parseSearchQuery)
  .handler(({ data }) => guard(async () => actions.search(await requireUser(), data)));

// ── own content, blocking, profiles, settings ────────────────────────────────────────────
export const editPost = createServerFn({ method: "POST" })
  .inputValidator(V.parseEditPost)
  .handler(({ data }) => guard(async () => social.editPost(await requireUser(), data)));

export const editComment = createServerFn({ method: "POST" })
  .inputValidator(V.parseEditComment)
  .handler(({ data }) => guard(async () => social.editComment(await requireUser(), data)));

export const deleteOwnContent = createServerFn({ method: "POST" })
  .inputValidator(V.parseDeleteOwn)
  .handler(({ data }) => guard(async () => social.deleteOwn(await requireUser(), data)));

export const setBlockState = createServerFn({ method: "POST" })
  .inputValidator(V.parseBlock)
  .handler(({ data }) => guard(async () => social.setBlock(await requireUser(), data)));

export const getProfile = createServerFn({ method: "GET" })
  .inputValidator(V.parseUserParam)
  .handler(({ data }) => guard(async () => social.getProfile(await requireUser(), data)));

export const getSettings = createServerFn({ method: "GET" }).handler(() =>
  guard(async () => social.getSettings(await requireUser())),
);

export const updateProfile = createServerFn({ method: "POST" })
  .inputValidator(V.parseProfile)
  .handler(({ data }) => guard(async () => social.updateProfile(await requireUser(), data)));

export const saveNotifyPrefs = createServerFn({ method: "POST" })
  .inputValidator(V.parseNotifyPrefs)
  .handler(({ data }) => guard(async () => social.setNotifyPrefs(await requireUser(), data)));

export const uploadAvatar = createServerFn({ method: "POST" })
  .inputValidator(V.parseAvatar)
  .handler(({ data }) => guard(async () => social.setAvatar(await requireUser(), data)));

export const removeAvatar = createServerFn({ method: "POST" }).handler(() =>
  guard(async () => social.clearAvatar(await requireUser())),
);

export const downloadMyData = createServerFn({ method: "GET" }).handler(() =>
  guard(async () => social.exportMyData(await requireUser())),
);

/** Public facts about a discussion for page titles and link previews. No session needed. */
export const getPostMeta = createServerFn({ method: "GET" })
  .inputValidator(V.parseId)
  .handler(({ data }) => guard(async () => actions.postMeta(data)));

export const getSentiment = createServerFn({ method: "GET" })
  .inputValidator(V.parseSymbolParam)
  .handler(({ data }) =>
    guard(async () => actions.getSentiment((await viewerForPage()).id, data.symbol)),
  );

export const voteSentiment = createServerFn({ method: "POST" })
  .inputValidator(V.parseSentimentVote)
  .handler(({ data }) => guard(async () => actions.setSentiment(await requireUser(), data)));

export const getAlerts = createServerFn({ method: "GET" })
  .inputValidator(V.parseSymbolParam)
  .handler(({ data }) => guard(async () => alerts.listAlerts(await requireUser(), data.symbol)));

export const addAlert = createServerFn({ method: "POST" })
  .inputValidator(V.parseAlert)
  .handler(({ data }) => guard(async () => alerts.createAlert(await requireUser(), data)));

export const removeAlert = createServerFn({ method: "POST" })
  .inputValidator(V.parseAlertId)
  .handler(({ data }) => guard(async () => alerts.deleteAlert(await requireUser(), data.id)));

export const pinCommentFn = createServerFn({ method: "POST" })
  .inputValidator(V.parsePin)
  .handler(({ data }) => guard(async () => social.pinComment(await requireUser(), data)));

export const requestReset = createServerFn({ method: "POST" })
  .inputValidator(V.parseEmailOnly)
  .handler(({ data }) =>
    guard(async () => {
      needSupabase();
      await supabaseAuth.requestPasswordReset(data.email);
    }),
  );

export const setNewPassword = createServerFn({ method: "POST" })
  .inputValidator(V.parseNewPassword)
  .handler(({ data }) =>
    guard(async () => {
      needSupabase();
      await supabaseAuth.updatePassword(data.password);
    }),
  );
