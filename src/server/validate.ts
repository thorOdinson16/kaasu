import { communityBySlug } from "@/data/communities";
import { companyBySymbol } from "@/data/companies";
import { FLAIRS, type Flair, type ResearchBody } from "@/lib/types";

import { ActionError } from "./errors";

/* Pure input validation for every server function. No schema library, no I/O. */

export const bad = (what: string): never => {
  throw new ActionError(`Invalid ${what}`);
};
export const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export const str = (v: unknown, what: string, max: number, min = 0): string => {
  if (typeof v !== "string" || v.length > max || v.trim().length < min) return bad(what);
  return v;
};
export const optStr = (v: unknown, what: string, max: number): string | null =>
  v === undefined || v === null || v === "" ? null : str(v, what, max);
export const strArr = (v: unknown, what: string, maxItems: number, maxLen: number): string[] => {
  if (!Array.isArray(v) || v.length > maxItems) return bad(what);
  return v.map((x) => str(x, what, maxLen));
};
export const idOf = (v: unknown, what = "id") => {
  const s = str(v, what, 40, 1);
  return /^[A-Za-z0-9_-]+$/.test(s) ? s : bad(what);
};
export const dirOf = (v: unknown): 1 | -1 => (v === 1 || v === -1 ? v : bad("vote"));
const field = (d: unknown, key: string): unknown => (isObj(d) ? d[key] : undefined);

export const USERNAME_RE = /^[A-Za-z0-9_-]{3,24}$/;

// ── votes, saves, follows, joins ─────────────────────────────────────────────────────────
export const parseVote = (d: unknown) => {
  if (!isObj(d)) return bad("input");
  const kind = d["kind"] === "comment" ? "comment" : d["kind"] === "post" ? "post" : bad("kind");
  return { kind, id: idOf(d["id"]), dir: dirOf(d["dir"]) };
};
export const parseId = (d: unknown) => ({ id: idOf(field(d, "id")) });
export const parseJoin = (d: unknown) => {
  const slug = idOf(field(d, "slug"), "community");
  return communityBySlug(slug) ? { slug } : bad("community");
};
export const parseFollowCompany = (d: unknown) => {
  const company = companyBySymbol(str(field(d, "symbol"), "symbol", 20, 1));
  return company ? { symbol: company.symbol } : bad("symbol");
};
export const parseUsername = (d: unknown) => ({
  username: str(field(d, "username"), "user", 24, 3),
});

// ── posts and comments ───────────────────────────────────────────────────────────────────
export const parseResearch = (v: unknown): ResearchBody | null => {
  if (v === undefined || v === null) return null;
  if (!isObj(v)) return bad("research");
  const metrics = Array.isArray(v["metrics"]) ? v["metrics"].slice(0, 20) : [];
  return {
    thesis: str(v["thesis"] ?? "", "thesis", 10000),
    evidence: str(v["evidence"] ?? "", "evidence", 10000),
    assumptions: str(v["assumptions"] ?? "", "assumptions", 10000),
    risks: str(v["risks"] ?? "", "risks", 10000),
    sources: str(v["sources"] ?? "", "sources", 5000),
    horizon: str(v["horizon"] ?? "", "horizon", 100),
    metrics: metrics.map((m) =>
      isObj(m)
        ? {
            label: str(m["label"] ?? "", "metric", 100),
            value: str(m["value"] ?? "", "metric", 100),
          }
        : bad("metric"),
    ),
  };
};

const flairOf = (v: unknown): Flair => FLAIRS.find((f) => f === v) ?? bad("flair");

export const parseCreatePost = (d: unknown) => {
  if (!isObj(d)) return bad("post");
  const community = str(d["community"], "community", 60, 1);
  if (!communityBySlug(community)) return bad("community");
  const link = optStr(d["link"], "link", 500);
  if (link && !/^https?:\/\//i.test(link)) return bad("link");
  const image = optStr(d["image"], "image", 2_000_000);
  if (image && !/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(image)) return bad("image");
  return {
    id: idOf(d["id"]),
    title: str(d["title"], "title", 300, 3),
    body: str(d["body"], "body", 20000),
    community,
    flair: flairOf(d["flair"]),
    tags: strArr(d["tags"], "tags", 20, 60),
    companies: strArr(d["companies"], "companies", 10, 20),
    instruments: strArr(d["instruments"], "instruments", 10, 20),
    newsId: optStr(d["newsId"], "newsId", 40),
    research: parseResearch(d["research"]),
    image,
    link,
  };
};

export const parseCreateComment = (d: unknown) => {
  if (!isObj(d)) return bad("comment");
  return {
    id: idOf(d["id"]),
    postId: idOf(d["postId"], "post"),
    parentId: d["parentId"] === null || d["parentId"] === undefined ? null : idOf(d["parentId"]),
    body: str(d["body"], "comment", 10000, 2),
  };
};

// ── drafts, notifications, reports, waitlist ─────────────────────────────────────────────
export const parseDraft = (d: unknown) => {
  if (!isObj(d)) return bad("draft");
  return {
    id: idOf(d["id"]),
    data: {
      mode: d["mode"] === "analysis" ? ("analysis" as const) : ("quick" as const),
      title: str(d["title"] ?? "", "title", 300),
      body: str(d["body"] ?? "", "body", 20000),
      community: str(d["community"] ?? "", "community", 60),
      flair: flairOf(d["flair"]),
      companies: strArr(d["companies"] ?? [], "companies", 10, 20),
    },
  };
};
export const parseIds = (d: unknown) => ({ ids: strArr(field(d, "ids"), "ids", 200, 60) });
export const parseReport = (d: unknown) => {
  if (!isObj(d)) return bad("report");
  return { targetId: idOf(d["targetId"], "target"), reason: str(d["reason"], "reason", 200, 1) };
};
export const parseWaitlist = (d: unknown) => {
  const plan = str(field(d, "plan"), "plan", 20, 1);
  return ["free", "plus", "pro"].includes(plan) ? { plan } : bad("plan");
};

// ── demo identity ────────────────────────────────────────────────────────────────────────
export const parseSignIn = (d: unknown) => {
  const username = str(field(d, "username"), "username", 24, 3).trim();
  if (!USERNAME_RE.test(username) || /^guest-/i.test(username)) return bad("username");
  return { username };
};
