import { communityBySlug } from "@/data/communities";
import { companyBySymbol } from "@/data/companies";
import { instrumentById } from "@/data/instruments";
import { TIMEFRAMES, type Timeframe } from "@/lib/series";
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
  const kind: "post" | "comment" =
    d["kind"] === "comment" ? "comment" : d["kind"] === "post" ? "post" : bad("kind");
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

const parsePrediction = (v: unknown) => {
  if (v === null || v === undefined) return null;
  if (!isObj(v)) return bad("prediction");
  const symbol = companyBySymbol(str(v["symbol"], "symbol", 20, 1))?.symbol ?? bad("symbol");
  const direction =
    v["direction"] === "above"
      ? ("above" as const)
      : v["direction"] === "below"
        ? ("below" as const)
        : bad("direction");
  const target = v["target"];
  if (typeof target !== "number" || !Number.isFinite(target) || target <= 0 || target > 10_000_000)
    return bad("target");
  const dueDate = str(v["dueDate"], "dueDate", 10, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || Number.isNaN(Date.parse(dueDate)))
    return bad("dueDate");
  const days = (Date.parse(dueDate) - Date.now()) / 86_400_000;
  if (days < 0 || days > 731) return bad("dueDate");
  return { symbol, direction, target: Math.round(target * 100) / 100, dueDate };
};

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
    prediction: parsePrediction(d["prediction"]),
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

// ── real accounts (Supabase Auth) ───────────────────────────────────────────────────────
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const email = (v: unknown) => {
  const e = str(v, "email", 254, 3).trim().toLowerCase();
  return EMAIL_RE.test(e) ? e : bad("email");
};
const password = (v: unknown, min: number) => {
  const pw = str(v, "password", 72, min); // 72 bytes is bcrypt's limit
  return pw.length >= min ? pw : bad("password");
};

export const parseSignUp = (d: unknown) => {
  const username = str(field(d, "username"), "username", 24, 3).trim();
  if (!USERNAME_RE.test(username) || /^guest-/i.test(username)) return bad("username");
  return {
    username,
    email: email(field(d, "email")),
    password: password(field(d, "password"), 8),
  };
};

/** Log in with an email address or a username, plus the password. */
export const parseLogin = (d: unknown) => {
  const raw = str(field(d, "identifier"), "email or username", 254, 1).trim();
  const identifier = raw.includes("@") ? email(raw) : USERNAME_RE.test(raw) ? raw : bad("username");
  return { identifier, password: password(field(d, "password"), 1) };
};

// ── moderation ───────────────────────────────────────────────────────────────────────────
export const MOD_ACTIONS = ["remove", "restore", "lock", "unlock", "dismiss"] as const;
export type ModAction = (typeof MOD_ACTIONS)[number];

export const parseModerate = (d: unknown) => {
  if (!isObj(d)) return bad("action");
  const action = MOD_ACTIONS.find((a) => a === d["action"]) ?? bad("action");
  const kind: "post" | "comment" =
    d["kind"] === "comment" ? "comment" : d["kind"] === "post" ? "post" : bad("kind");
  if (kind === "comment" && (action === "lock" || action === "unlock")) return bad("action");
  return { kind, id: idOf(d["id"]), action, note: optStr(d["note"], "note", 500) };
};

export const parseBan = (d: unknown) => {
  if (!isObj(d)) return bad("input");
  return { username: str(d["username"], "user", 24, 3), banned: d["banned"] === true };
};

// ── editing, blocking, profiles, settings ────────────────────────────────────────────────
export const parseEditPost = (d: unknown) => {
  if (!isObj(d)) return bad("post");
  return {
    id: idOf(d["id"]),
    title: str(d["title"], "title", 300, 3),
    body: str(d["body"], "body", 20000),
    tags: strArr(d["tags"], "tags", 20, 60),
  };
};
export const parseEditComment = (d: unknown) => {
  if (!isObj(d)) return bad("comment");
  return { id: idOf(d["id"]), body: str(d["body"], "comment", 10000, 2) };
};
export const parseDeleteOwn = (d: unknown) => {
  if (!isObj(d)) return bad("input");
  const kind: "post" | "comment" =
    d["kind"] === "comment" ? "comment" : d["kind"] === "post" ? "post" : bad("kind");
  return { kind, id: idOf(d["id"]) };
};
export const parseBlock = (d: unknown) => {
  if (!isObj(d)) return bad("input");
  const kind =
    d["kind"] === "block" || d["kind"] === "mute" || d["kind"] === "none" ? d["kind"] : bad("kind");
  return { username: str(d["username"], "user", 24, 3), kind };
};

export const NOTIFY_KINDS = [
  "reply",
  "comment",
  "upvote",
  "company",
  "research",
  "follow",
] as const;
export const parseNotifyPrefs = (d: unknown) => {
  if (!isObj(d)) return bad("preferences");
  const prefs: Record<string, boolean> = {};
  for (const k of NOTIFY_KINDS) prefs[k] = d[k] !== false;
  return { prefs };
};

export const parseProfile = (d: unknown) => {
  if (!isObj(d)) return bad("profile");
  const disclosures = Array.isArray(d["disclosures"]) ? d["disclosures"] : [];
  if (disclosures.length > 5) return bad("disclosures");
  return {
    displayName: str(d["displayName"], "name", 40, 1).trim(),
    bio: str(d["bio"] ?? "", "bio", 500),
    interests: strArr(d["interests"] ?? [], "interests", 10, 40),
    disclosures: disclosures.map((x) => ({ text: str(x, "disclosure", 200, 1), verified: false })),
  };
};

const AVATAR_RE = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;
export const parseAvatar = (d: unknown) => {
  const url = str(field(d, "dataUrl"), "image", 400_000, 20);
  const m = AVATAR_RE.exec(url);
  if (!m) return bad("image");
  return { type: m[1]!, base64: m[2]! };
};

// ── lazy loading and search ──────────────────────────────────────────────────────────────
export const parsePostId = (d: unknown) => ({ postId: idOf(field(d, "postId"), "post") });
export const parseUserParam = (d: unknown) => ({
  username: str(field(d, "username"), "user", 24, 3),
});
export const parseMorePosts = (d: unknown) => {
  if (!isObj(d)) return bad("input");
  const before =
    typeof d["before"] === "number" && Number.isFinite(d["before"]) ? d["before"] : bad("cursor");
  return {
    before,
    community: optStr(d["community"], "community", 60),
    company: optStr(d["company"], "company", 20),
    instrument: optStr(d["instrument"], "instrument", 20),
    author: optStr(d["author"], "author", 24),
  };
};
export const parseSearchQuery = (d: unknown) => ({
  q: str(field(d, "q"), "query", 80, 1).trim(),
});

// ── market data ──────────────────────────────────────────────────────────────────────────
/** `c:<SYMBOL>` for a known company, `i:<id>` for a known instrument. */
export const marketKeyOf = (v: unknown): string => {
  const k = str(v, "key", 40, 3);
  if (k.startsWith("c:") && companyBySymbol(k.slice(2)))
    return `c:${companyBySymbol(k.slice(2))!.symbol}`;
  if (k.startsWith("i:") && instrumentById(k.slice(2)))
    return `i:${instrumentById(k.slice(2))!.id}`;
  return bad("key");
};

export const parseHistory = (d: unknown) => {
  const tf: Timeframe = TIMEFRAMES.find((t) => t === field(d, "tf")) ?? bad("timeframe");
  return { key: marketKeyOf(field(d, "key")), tf };
};

export const parseSymbolParam = (d: unknown) => {
  const company = companyBySymbol(str(field(d, "symbol"), "symbol", 20, 1));
  return company ? { symbol: company.symbol } : bad("symbol");
};

export const parseSentimentVote = (d: unknown) => {
  const side = field(d, "side");
  return {
    ...parseSymbolParam(d),
    side: side === "bull" ? ("bull" as const) : side === "bear" ? ("bear" as const) : bad("side"),
  };
};

/** A company or instrument key, or "market" for the general feed. */
export const parseNewsKey = (d: unknown) => {
  const v = field(d, "key");
  return { key: v === "market" ? "market" : marketKeyOf(v) };
};

// ── price alerts ─────────────────────────────────────────────────────────────────────────
export const parseAlert = (d: unknown) => {
  const direction = field(d, "direction");
  const level = field(d, "level");
  if (typeof level !== "number" || !Number.isFinite(level) || level <= 0 || level > 10_000_000)
    return bad("level");
  return {
    ...parseSymbolParam(d),
    direction:
      direction === "above"
        ? ("above" as const)
        : direction === "below"
          ? ("below" as const)
          : bad("direction"),
    level: Math.round(level * 100) / 100,
  };
};
export const parseAlertId = (d: unknown) => {
  const id = field(d, "id");
  return { id: typeof id === "number" && Number.isInteger(id) && id > 0 ? id : bad("id") };
};

export const parsePin = (d: unknown) => {
  if (!isObj(d)) return bad("input");
  return {
    postId: idOf(d["postId"], "post"),
    commentId:
      d["commentId"] === null || d["commentId"] === undefined ? null : idOf(d["commentId"]),
  };
};

export const parseEmailOnly = (d: unknown) => ({ email: email(field(d, "email")) });
export const parseNewPassword = (d: unknown) => ({ password: password(field(d, "password"), 8) });
