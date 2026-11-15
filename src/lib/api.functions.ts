import { createServerFn } from "@tanstack/react-start";

import * as actions from "@/server/actions.server";
import { endSession, requireUser, startSession } from "@/server/auth.server";
import { guard } from "@/server/errors";
import * as V from "@/server/validate";

import type { Bootstrap } from "./api-types";

/*
 * Server functions: the app's whole backend API. Each is a thin wrapper that validates input,
 * resolves the cookie-session user and calls an action in src/server/actions.server.ts.
 */

export const getBootstrap = createServerFn({ method: "GET" }).handler((): Promise<Bootstrap> =>
  guard(async () => actions.bootstrap(await requireUser())),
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

// ── demo identity (replaced by Supabase Auth later) ──────────────────────────────────────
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
