import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Ban, Check, Lock, LockOpen, ShieldX, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { NotFoundPanel, Page, SectionTitle } from "@/components/kaasu/Page";
import { Button } from "@/components/ui/button";
import { getAuditLog, getModerationQueue, moderateContent, setUserBan } from "@/lib/api.functions";
import type { QueueItem } from "@/lib/api-types";
import { useKaasu } from "@/lib/store";
import { timeAgo } from "@/lib/time";

export const Route = createFileRoute("/moderation")({
  head: () => ({ meta: [{ title: "Moderation — Kaasu" }] }),
  component: Moderation,
});

type Action = "remove" | "restore" | "lock" | "unlock" | "dismiss";

function Moderation() {
  const { me } = useKaasu();
  const qc = useQueryClient();
  const enabled = me.isModerator;
  const queue = useQuery({ queryKey: ["mod-queue"], queryFn: () => getModerationQueue(), enabled });
  const audit = useQuery({ queryKey: ["mod-audit"], queryFn: () => getAuditLog(), enabled });

  if (!me.isModerator) return <NotFoundPanel what="Page" />;

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["mod-queue"] });
    void qc.invalidateQueries({ queryKey: ["mod-audit"] });
  };

  const act = async (item: QueueItem, action: Action) => {
    try {
      await moderateContent({ data: { kind: item.kind, id: item.id, action, note: null } });
      toast.success(`Done: ${action}`);
      refresh();
    } catch (e) {
      toast.error("Couldn't apply that", {
        description: e instanceof Error ? e.message : undefined,
      });
    }
  };

  const ban = async (username: string, banned: boolean) => {
    if (banned && !window.confirm(`Suspend ${username}? They'll be able to read but not post.`))
      return;
    try {
      await setUserBan({ data: { username, banned } });
      toast.success(banned ? `${username} suspended` : `${username} restored`);
      refresh();
    } catch (e) {
      toast.error("Couldn't update the account", {
        description: e instanceof Error ? e.message : undefined,
      });
    }
  };

  const items = queue.data ?? [];

  return (
    <Page wide>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[28px]">Moderation</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Open reports, grouped by item. Every action is recorded in the audit log below.
      </p>

      <section className="mt-6">
        <SectionTitle>Reported content ({items.length})</SectionTitle>
        {queue.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : items.length === 0 ? (
          <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
            The queue is clear. Nothing has been reported.
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((it) => (
              <li key={`${it.kind}:${it.id}`} className="panel p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="rounded bg-elevated px-1.5 py-0.5 font-medium text-foreground">
                    {it.kind}
                  </span>
                  <span>
                    by{" "}
                    <Link
                      to="/profile/$username"
                      params={{ username: it.author }}
                      className="text-foreground hover:underline"
                    >
                      {it.author}
                    </Link>
                  </span>
                  <span>·</span>
                  <span>
                    {it.reports} {it.reports === 1 ? "report" : "reports"}, first{" "}
                    {timeAgo(it.firstReportedAt)}
                  </span>
                  {it.removed && <span className="text-down">· already removed</span>}
                  {it.locked && <span className="text-warning">· locked</span>}
                </div>
                {it.title && <h3 className="mt-2 font-display font-semibold">{it.title}</h3>}
                <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                  {it.excerpt}
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {it.reasons.map((r) => (
                    <span
                      key={r}
                      className="rounded bg-warning/10 px-1.5 py-0.5 text-[11px] text-warning"
                    >
                      {r}
                    </span>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="xs" variant="soft" asChild>
                    <Link to="/discussion/$id" params={{ id: it.postId }}>
                      Open
                    </Link>
                  </Button>
                  {it.removed ? (
                    <Button size="xs" variant="soft" onClick={() => act(it, "restore")}>
                      <Undo2 /> Restore
                    </Button>
                  ) : (
                    <Button size="xs" variant="destructive" onClick={() => act(it, "remove")}>
                      <ShieldX /> Remove
                    </Button>
                  )}
                  {it.kind === "post" && (
                    <Button
                      size="xs"
                      variant="soft"
                      onClick={() => act(it, it.locked ? "unlock" : "lock")}
                    >
                      {it.locked ? <LockOpen /> : <Lock />} {it.locked ? "Unlock" : "Lock"}
                    </Button>
                  )}
                  <Button size="xs" variant="subtle" onClick={() => act(it, "dismiss")}>
                    <Check /> Dismiss
                  </Button>
                  <Button size="xs" variant="subtle" onClick={() => ban(it.author, true)}>
                    <Ban /> Suspend author
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <SectionTitle>Audit log</SectionTitle>
        {(audit.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">No moderator actions yet.</p>
        ) : (
          <div className="panel divide-y">
            {(audit.data ?? []).map((a) => (
              <div key={a.id} className="flex flex-wrap items-center gap-x-3 px-4 py-2 text-sm">
                <span className="num text-xs text-muted-foreground">{timeAgo(a.createdAt)}</span>
                <span className="font-medium">{a.actor ?? "(deleted)"}</span>
                <span className="text-muted-foreground">{a.action}</span>
                <span className="num text-xs">{a.targetId}</span>
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 flex items-center gap-2">
          <p className="text-xs text-muted-foreground">
            Restore a suspended account from its profile page or with the audit entry's username:
          </p>
          <Button
            size="xs"
            variant="subtle"
            onClick={() => {
              const u = window.prompt("Username to restore:");
              if (u) void ban(u.trim(), false);
            }}
          >
            Restore a user
          </Button>
        </div>
      </section>
    </Page>
  );
}
