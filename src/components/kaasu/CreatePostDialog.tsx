import { useNavigate } from "@tanstack/react-router";
import {
  FileText,
  ImagePlus,
  Link2,
  MessageSquarePlus,
  Plus,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { communities } from "@/data/communities";
import { companyBySymbol } from "@/data/companies";
import { instrumentById } from "@/data/instruments";
import { newsById } from "@/data/news";
import { useKaasu } from "@/lib/store";
import { FLAIRS, type Flair, type ResearchBody } from "@/lib/types";
import { cn } from "@/lib/utils";

import { CommunityIcon, UserAvatar } from "./Identity";
import { InstrumentPicker } from "./InstrumentPicker";
import { MarkdownEditor } from "./MarkdownEditor";
import { FlairBadge } from "./PostMeta";
import { RichText } from "./RichText";

type Mode = "quick" | "analysis";
const HORIZONS = ["Under 3 months", "3–12 months", "1–2 years", "2–3 years", "3+ years"];

interface FormState {
  mode: Mode;
  title: string;
  body: string;
  community: string;
  flair: Flair;
  companies: string[];
  instruments: string[];
  extraTags: string;
  thesis: string;
  evidence: string;
  assumptions: string;
  risks: string;
  sources: string;
  horizon: string;
  metrics: { label: string; value: string }[];
  image?: string | undefined;
  link: string;
  newsId?: string | undefined;
  draftId?: string | undefined;
  predOn: boolean;
  predSymbol: string;
  predDir: "above" | "below";
  predTarget: string;
  predDue: string;
}

const EMPTY: FormState = {
  mode: "quick",
  title: "",
  body: "",
  community: "",
  flair: "Discussion",
  companies: [],
  instruments: [],
  extraTags: "",
  thesis: "",
  evidence: "",
  assumptions: "",
  risks: "",
  sources: "",
  horizon: "1–2 years",
  metrics: [],
  link: "",
  predOn: false,
  predSymbol: "",
  predDir: "above",
  predTarget: "",
  predDue: "",
};

export function CreatePostDialog() {
  const { composer, closeComposer, addPost, saveDraft, deleteDraft, state, me, authMode } =
    useKaasu();
  const live = authMode === "supabase";
  const navigate = useNavigate();
  const [f, setF] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<string[]>([]);
  const [showTable, setShowTable] = useState(false);
  const [mobilePreview, setMobilePreview] = useState(false);

  useEffect(() => {
    if (!composer.open) return;
    const p = composer.prefill;
    const draft = p.draftId ? state.drafts.find((d) => d.id === p.draftId) : undefined;
    setErrors([]);
    setShowTable(false);
    setMobilePreview(false);
    setF({
      ...EMPTY,
      mode: draft?.mode ?? p.mode ?? "quick",
      title: draft?.title ?? p.title ?? "",
      body: draft?.body ?? p.body ?? "",
      community: draft?.community ?? p.community ?? "",
      flair:
        draft?.flair ??
        p.flair ??
        (p.mode === "analysis" ? "Analysis" : p.newsId ? "News" : "Discussion"),
      companies: draft?.companies ?? p.companies ?? [],
      instruments: p.instruments ?? [],
      link: p.link ?? "",
      newsId: p.newsId,
      draftId: draft?.id,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composer.open]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));
  const news = f.newsId ? newsById(f.newsId) : undefined;
  const isAnalysis = f.mode === "analysis";

  const tags = Array.from(
    new Set([
      ...f.companies,
      ...f.instruments.map((i) => instrumentById(i)?.tag ?? i),
      ...f.extraTags
        .split(/[,\s]+/)
        .map((t) => t.replace(/^#/, "").trim())
        .filter(Boolean),
    ]),
  ).slice(0, 8);

  const research: ResearchBody | undefined = isAnalysis
    ? {
        thesis: f.thesis.trim(),
        evidence: f.evidence.trim(),
        assumptions: f.assumptions.trim(),
        risks: f.risks.trim(),
        sources: f.sources.trim(),
        horizon: f.horizon,
        metrics: f.metrics.filter((m) => m.label.trim() && m.value.trim()),
      }
    : undefined;

  const bodyText = isAnalysis ? f.body.trim() || f.thesis.trim() : f.body.trim();

  const validate = () => {
    const e: string[] = [];
    if (f.title.trim().length < 8) e.push("Add a title of at least 8 characters.");
    if (!f.community) e.push("Choose a community.");
    if (isAnalysis && f.thesis.trim().length < 20)
      e.push("State your thesis or market argument (20+ characters).");
    if (isAnalysis && f.risks.trim().length < 10)
      e.push("List risks and opposing views — balanced analysis is required.");
    if (!isAnalysis && bodyText.length < 10) e.push("Write a few words for the main text.");
    if (f.predOn) {
      const t = Number(f.predTarget);
      if (!f.companies.includes(f.predSymbol)) e.push("Pick the company your prediction is about.");
      if (!Number.isFinite(t) || t <= 0) e.push("Enter a price target for your prediction.");
      if (!f.predDue || f.predDue <= new Date().toISOString().slice(0, 10))
        e.push("Choose a prediction date in the future.");
    }
    setErrors(e);
    return e.length === 0;
  };

  const publish = () => {
    if (!validate()) return;
    const post = addPost({
      title: f.title.trim(),
      body: bodyText,
      community: f.community,
      flair: f.flair,
      companies: f.companies,
      instruments: f.instruments,
      tags,
      newsId: f.newsId,
      research,
      image: f.image,
      link: f.link.trim() || undefined,
      prediction: f.predOn
        ? {
            symbol: f.predSymbol,
            direction: f.predDir,
            target: Number(f.predTarget),
            dueDate: f.predDue,
          }
        : undefined,
    });
    if (f.draftId) deleteDraft(f.draftId);
    closeComposer();
    toast.success(live ? "Post published" : "Published to your demo feed", {
      ...(live ? {} : { description: "Saved to the local database — not a public network." }),
      action: {
        label: "Open post",
        onClick: () => navigate({ to: "/discussion/$id", params: { id: post.id } }),
      },
    });
  };

  const draft = () => {
    if (!f.title.trim() && !f.body.trim() && !f.thesis.trim()) {
      setErrors(["Write something before saving a draft."]);
      return;
    }
    saveDraft({
      id: f.draftId,
      mode: f.mode,
      title: f.title,
      body: isAnalysis ? f.thesis : f.body,
      community: f.community,
      flair: f.flair,
      companies: f.companies,
    });
    closeComposer();
    toast("Draft saved");
  };

  const onImage = (file?: File) => {
    if (!file) return;
    if (file.size > 1_500_000) {
      toast.error("Image too large (max 1.5 MB)");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => set("image", String(reader.result));
    reader.readAsDataURL(file);
  };

  const community = communities.find((c) => c.slug === f.community);
  const flairOptions: readonly Flair[] = isAnalysis
    ? (["Analysis", "Bullish", "Bearish", "Educational"] as const)
    : FLAIRS;

  return (
    <Dialog open={composer.open} onOpenChange={(o) => !o && closeComposer()}>
      <DialogContent className="flex max-h-[92vh] max-w-6xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b px-5 py-4 text-left">
          <div className="flex items-center justify-between gap-3 pr-8">
            <div>
              <DialogTitle className="font-display text-xl">Create a post</DialogTitle>
              <DialogDescription>
                {live
                  ? "Share an idea, a question or your analysis with the community."
                  : "Prototype: posts are saved to the local database."}
              </DialogDescription>
            </div>
            {state.drafts.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="soft" size="sm">
                    Drafts ({state.drafts.length})
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuLabel>Saved drafts</DropdownMenuLabel>
                  {state.drafts.map((d) => (
                    <DropdownMenuItem
                      key={d.id}
                      onSelect={() =>
                        setF({
                          ...EMPTY,
                          mode: d.mode,
                          title: d.title,
                          body: d.mode === "quick" ? d.body : "",
                          thesis: d.mode === "analysis" ? d.body : "",
                          community: d.community,
                          flair: d.flair,
                          companies: d.companies,
                          draftId: d.id,
                        })
                      }
                    >
                      <span className="truncate">{d.title || "Untitled draft"}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
          <div className="mt-3 flex gap-1 rounded-lg bg-surface p-1" role="tablist">
            {(
              [
                ["quick", "Quick discussion", MessageSquarePlus],
                ["analysis", "Detailed analysis", FileText],
              ] as const
            ).map(([m, label, Icon]) => (
              <button
                key={m}
                role="tab"
                aria-selected={f.mode === m}
                onClick={() =>
                  setF((s) => ({
                    ...s,
                    mode: m,
                    flair:
                      m === "analysis"
                        ? "Analysis"
                        : s.flair === "Analysis"
                          ? "Discussion"
                          : s.flair,
                  }))
                }
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  f.mode === m
                    ? "bg-elevated text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </div>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
          <div
            className={cn(
              "min-h-0 space-y-4 overflow-y-auto px-5 py-4",
              mobilePreview && "hidden lg:block",
            )}
          >
            {news && (
              <div className="flex items-start gap-2 rounded-md bg-info/10 p-3 text-sm text-info">
                <span className="flex-1">Linked story: {news.headline}</span>
                <button aria-label="Unlink story" onClick={() => set("newsId", undefined)}>
                  <X className="size-4" />
                </button>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Community</Label>
                <Select value={f.community} onValueChange={(v) => set("community", v)}>
                  <SelectTrigger aria-label="Community">
                    <SelectValue placeholder="Choose a community" />
                  </SelectTrigger>
                  <SelectContent>
                    {communities.map((c) => (
                      <SelectItem key={c.slug} value={c.slug}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {isAnalysis && (
                <div className="space-y-1.5">
                  <Label>Time horizon</Label>
                  <Select value={f.horizon} onValueChange={(v) => set("horizon", v)}>
                    <SelectTrigger aria-label="Time horizon">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {HORIZONS.map((h) => (
                        <SelectItem key={h} value={h}>
                          {h}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Post flair</Label>
              <div className="flex flex-wrap gap-1.5">
                {flairOptions.map((fl) => (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => set("flair", fl)}
                    aria-pressed={f.flair === fl}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs transition-colors",
                      f.flair === fl
                        ? "border-primary bg-primary/15 text-primary"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {fl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="post-title">{isAnalysis ? "Research title" : "Post title"}</Label>
              <Input
                id="post-title"
                value={f.title}
                maxLength={180}
                onChange={(e) => set("title", e.target.value)}
                placeholder={
                  isAnalysis
                    ? "e.g. Bull case: margin recovery at…"
                    : "What's happening in the markets?"
                }
              />
            </div>

            {!isAnalysis ? (
              <div className="space-y-1.5">
                <Label htmlFor="post-body">Main text</Label>
                <MarkdownEditor
                  id="post-body"
                  value={f.body}
                  onChange={(v) => set("body", v)}
                  rows={6}
                  placeholder="Share your view, question or observation. Use $TICKER to tag a company."
                />
              </div>
            ) : (
              <>
                {(
                  [
                    [
                      "thesis",
                      "Investment thesis or market argument",
                      "What do you believe, and why?",
                    ],
                    [
                      "evidence",
                      "Supporting evidence",
                      "Data, trends or observations that support it.",
                    ],
                    ["assumptions", "Key assumptions", "What has to be true for this to work?"],
                    [
                      "risks",
                      "Risks and opposing views",
                      "Steel-man the other side. What would prove you wrong?",
                    ],
                    ["sources", "Sources", "Filings, reports or articles you relied on."],
                  ] as const
                ).map(([k, label, ph]) => (
                  <div key={k} className="space-y-1.5">
                    <Label htmlFor={`f-${k}`}>{label}</Label>
                    <Textarea
                      id={`f-${k}`}
                      value={f[k]}
                      onChange={(e) => set(k, e.target.value)}
                      placeholder={ph}
                      rows={k === "thesis" ? 3 : 2}
                    />
                  </div>
                ))}
              </>
            )}

            <div className="space-y-1.5">
              <Label>Related company or market</Label>
              <InstrumentPicker
                companies={f.companies}
                instruments={f.instruments}
                onChange={(n) => setF((s) => ({ ...s, ...n }))}
              />
            </div>

            {f.companies.length > 0 && (
              <div className="space-y-2 rounded-md border p-3">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={f.predOn}
                    onChange={(e) =>
                      setF((s) => ({
                        ...s,
                        predOn: e.target.checked,
                        predSymbol: s.predSymbol || (s.companies[0] ?? ""),
                      }))
                    }
                  />
                  Add a dated price prediction
                </label>
                {f.predOn && (
                  <div className="grid gap-2 sm:grid-cols-4">
                    <select
                      aria-label="Company"
                      className="h-9 rounded-md border bg-background px-2 text-sm"
                      value={f.predSymbol}
                      onChange={(e) => set("predSymbol", e.target.value)}
                    >
                      {f.companies.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Direction"
                      className="h-9 rounded-md border bg-background px-2 text-sm"
                      value={f.predDir}
                      onChange={(e) => set("predDir", e.target.value as "above" | "below")}
                    >
                      <option value="above">above</option>
                      <option value="below">below</option>
                    </select>
                    <Input
                      aria-label="Price target in rupees"
                      inputMode="decimal"
                      placeholder="₹ target"
                      value={f.predTarget}
                      onChange={(e) => set("predTarget", e.target.value)}
                    />
                    <Input
                      aria-label="Date"
                      type="date"
                      value={f.predDue}
                      onChange={(e) => set("predDue", e.target.value)}
                    />
                  </div>
                )}
                {f.predOn && (
                  <p className="text-xs text-muted-foreground">
                    It's judged at the first price available after the date, and the result is shown
                    on your profile. An opinion, not advice.
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="extra-tags">Extra tags</Label>
              <Input
                id="extra-tags"
                value={f.extraTags}
                onChange={(e) => set("extraTags", e.target.value)}
                placeholder="e.g. Valuation, QuarterlyResults"
              />
            </div>

            <div className="space-y-2">
              <Label>Attachments</Label>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="soft" size="sm" asChild>
                  <label className="cursor-pointer">
                    <ImagePlus /> Image or chart
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => onImage(e.target.files?.[0])}
                    />
                  </label>
                </Button>
                <Button
                  type="button"
                  variant={showTable || f.metrics.length ? "selected" : "soft"}
                  size="sm"
                  onClick={() => {
                    setShowTable(true);
                    if (!f.metrics.length) set("metrics", [{ label: "", value: "" }]);
                  }}
                >
                  <Table2 /> {isAnalysis ? "Financial metrics" : "Table"}
                </Button>
              </div>
              {f.image && (
                <div className="relative w-fit">
                  <img
                    src={f.image}
                    alt="Attachment preview"
                    className="max-h-40 rounded-md border"
                  />
                  <button
                    type="button"
                    aria-label="Remove image"
                    onClick={() => set("image", undefined)}
                    className="absolute right-1 top-1 rounded bg-background/80 p-1"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Link2 className="size-4 text-muted-foreground" />
                <Input
                  value={f.link}
                  onChange={(e) => set("link", e.target.value)}
                  placeholder="Add a link (https://…)"
                  aria-label="Link"
                />
              </div>
              {(showTable || f.metrics.length > 0) && (
                <div className="space-y-1.5 rounded-md border p-2">
                  {f.metrics.map((m, i) => (
                    <div key={i} className="flex gap-2">
                      <Input
                        value={m.label}
                        placeholder="Metric"
                        aria-label="Metric name"
                        onChange={(e) =>
                          set(
                            "metrics",
                            f.metrics.map((x, j) =>
                              j === i ? { ...x, label: e.target.value } : x,
                            ),
                          )
                        }
                      />
                      <Input
                        value={m.value}
                        placeholder="Value"
                        aria-label="Metric value"
                        className="num"
                        onChange={(e) =>
                          set(
                            "metrics",
                            f.metrics.map((x, j) =>
                              j === i ? { ...x, value: e.target.value } : x,
                            ),
                          )
                        }
                      />
                      <Button
                        type="button"
                        variant="subtle"
                        size="icon"
                        aria-label="Remove row"
                        onClick={() =>
                          set(
                            "metrics",
                            f.metrics.filter((_, j) => j !== i),
                          )
                        }
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="subtle"
                    size="xs"
                    onClick={() => set("metrics", [...f.metrics, { label: "", value: "" }])}
                  >
                    <Plus /> Add row
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Live preview */}
          <div
            className={cn(
              "min-h-0 overflow-y-auto border-l bg-surface/50 px-5 py-4",
              !mobilePreview && "hidden lg:block",
            )}
          >
            <div className="mb-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Live preview
            </div>
            <div className="rounded-lg bg-card p-4">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                {community && (
                  <span className="flex items-center gap-1.5 font-semibold text-foreground">
                    <CommunityIcon slug={community.slug} className="size-5" /> {community.name} ·
                  </span>
                )}
                <UserAvatar username={me.username} className="size-5 text-[8px]" />
                {me.username} · just now
                <FlairBadge flair={f.flair} />
              </div>
              <h3 className="mt-2 font-display text-lg font-semibold">
                {f.title || "Your title appears here"}
              </h3>
              {bodyText && !isAnalysis && (
                <RichText text={bodyText} className="mt-2 text-sm text-muted-foreground" />
              )}
              {isAnalysis && (
                <div className="mt-3 space-y-3 text-sm">
                  {(
                    [
                      ["Thesis", f.thesis],
                      ["Supporting evidence", f.evidence],
                      ["Key assumptions", f.assumptions],
                      ["Risks & opposing views", f.risks],
                      ["Sources", f.sources],
                    ] as const
                  )
                    .filter(([, v]) => v.trim())
                    .map(([k, v]) => (
                      <div key={k}>
                        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {k}
                        </div>
                        <RichText text={v} className="mt-1" />
                      </div>
                    ))}
                  <div className="text-xs text-muted-foreground">Horizon: {f.horizon}</div>
                </div>
              )}
              {f.image && <img src={f.image} alt="" className="mt-3 max-h-48 rounded-md border" />}
              {f.metrics.some((m) => m.label && m.value) && (
                <table className="mt-3 w-full text-sm">
                  <tbody>
                    {f.metrics
                      .filter((m) => m.label && m.value)
                      .map((m, i) => (
                        <tr key={i} className="border-b last:border-0">
                          <td className="py-1.5 text-muted-foreground">{m.label}</td>
                          <td className="num py-1.5 text-right">{m.value}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
              {f.link && <div className="mt-2 truncate text-sm text-info">{f.link}</div>}
              {tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {tags.map((t) => (
                    <span
                      key={t}
                      className={cn(
                        "num rounded px-1.5 py-0.5 text-[11px]",
                        companyBySymbol(t)
                          ? "bg-primary/10 text-primary"
                          : "bg-elevated text-muted-foreground",
                      )}
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Kaasu guidelines: no buy/sell calls or guaranteed-return claims, and disclose any
              position you hold in what you discuss.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t px-5 py-3 sm:flex-row sm:items-center">
          <div className="flex-1 text-sm text-down" role="alert">
            {errors[0]}
          </div>
          <div className="flex gap-2">
            <Button
              variant="subtle"
              className="lg:hidden"
              onClick={() => setMobilePreview((v) => !v)}
            >
              {mobilePreview ? "Edit" : "Preview"}
            </Button>
            <Button variant="soft" onClick={draft}>
              Save draft
            </Button>
            <Button onClick={publish}>Publish</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
