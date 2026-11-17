import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { UserAvatar } from "@/components/kaasu/Identity";
import { Page, SectionTitle } from "@/components/kaasu/Page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  downloadMyData,
  getSettings,
  removeAvatar,
  saveNotifyPrefs,
  updateProfile,
  uploadAvatar,
} from "@/lib/api.functions";
import { useKaasu } from "@/lib/store";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "Settings — Kaasu" }] }),
  component: Settings,
});

const NOTIFY: [string, string][] = [
  ["reply", "Replies to my comments"],
  ["mention", "Mentions of my @username"],
  ["comment", "Comments on my posts"],
  ["upvote", "Upvotes on my posts and comments"],
  ["company", "New discussions about companies I follow"],
  ["research", "Research from people I follow"],
  ["follow", "New followers"],
];

/** Center-crops and shrinks a picture to a 256px JPEG so it stays well under the upload limit. */
async function toAvatarDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const side = Math.min(bitmap.width, bitmap.height);
  canvas
    .getContext("2d")!
    .drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size,
    );
  return canvas.toDataURL("image/jpeg", 0.85);
}

function Settings() {
  const { me, isSignedIn, setBlock, resetDemo, refresh } = useKaasu();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["settings"], queryFn: () => getSettings() });
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [interests, setInterests] = useState("");
  const [disclosures, setDisclosures] = useState("");
  const [notify, setNotify] = useState<Record<string, boolean>>({});
  const [avatarKey, setAvatarKey] = useState(0);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!data) return;
    setDisplayName(data.displayName);
    setBio(data.bio);
    setInterests(data.interests.join(", "));
    setDisclosures(data.disclosures.map((d) => d.text).join("\n"));
    setNotify(data.notify);
  }, [data]);

  const fail = (what: string) => (e: unknown) =>
    toast.error(what, { description: e instanceof Error ? e.message : undefined });
  const reload = () => void qc.invalidateQueries({ queryKey: ["settings"] });

  if (!isSignedIn) {
    return (
      <Page>
        <div className="panel p-8 text-center">
          <h1 className="font-display text-xl font-semibold">Pick a name first</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Settings belong to an account. Log in with a demo name to edit your profile.
          </p>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[28px]">Settings</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Signed in as <span className="font-medium text-foreground">{me.username}</span>.
      </p>
      {isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading…</p>}

      <section className="panel mt-6 space-y-4 p-5">
        <SectionTitle>Profile</SectionTitle>
        <div className="flex items-center gap-4">
          <UserAvatar key={avatarKey} username={me.username} className="size-16 text-lg" />
          <div className="flex flex-wrap gap-2">
            <input
              ref={file}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              aria-label="Upload profile picture"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  await uploadAvatar({ data: { dataUrl: await toAvatarDataUrl(f) } });
                  toast.success("Profile picture updated");
                  setAvatarKey((k) => k + 1);
                  reload();
                } catch (err) {
                  fail("Couldn't upload that image")(err);
                }
                e.target.value = "";
              }}
            />
            <Button size="sm" variant="soft" onClick={() => file.current?.click()}>
              Upload picture
            </Button>
            {data?.hasAvatar && (
              <Button
                size="sm"
                variant="subtle"
                onClick={() =>
                  removeAvatar()
                    .then(() => {
                      setAvatarKey((k) => k + 1);
                      reload();
                    })
                    .catch(fail("Couldn't remove the picture"))
                }
              >
                Remove
              </Button>
            )}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="display-name">Display name</Label>
          <Input
            id="display-name"
            value={displayName}
            maxLength={40}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bio">Bio</Label>
          <Textarea
            id="bio"
            rows={3}
            maxLength={500}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="interests">Interests</Label>
          <Input
            id="interests"
            value={interests}
            placeholder="Indian equities, valuation, macro"
            onChange={(e) => setInterests(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="disclosures">Disclosures</Label>
          <Textarea
            id="disclosures"
            rows={3}
            value={disclosures}
            placeholder="One per line, e.g. Holds NIFTY 50 index funds."
            onChange={(e) => setDisclosures(e.target.value)}
          />
          <p className="text-[11px] text-muted-foreground">
            Disclosures are self-reported and shown as unverified. Up to five lines.
          </p>
        </div>
        <Button
          onClick={() =>
            updateProfile({
              data: {
                displayName,
                bio,
                interests: interests
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
                disclosures: disclosures
                  .split("\n")
                  .map((s) => ({ text: s.trim(), verified: false }))
                  .filter((d) => d.text),
              },
            })
              .then(() => {
                toast.success("Profile saved");
                reload();
                void refresh();
              })
              .catch(fail("Couldn't save your profile"))
          }
        >
          Save profile
        </Button>
      </section>

      <section className="panel mt-4 space-y-3 p-5">
        <SectionTitle>Notifications</SectionTitle>
        {NOTIFY.map(([key, label]) => (
          <label key={key} className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--primary)]"
              checked={notify[key] !== false}
              onChange={(e) => {
                const next = { ...notify, [key]: e.target.checked };
                setNotify(next);
                saveNotifyPrefs({ data: { ...next } }).catch(fail("Couldn't save that"));
              }}
            />
            {label}
          </label>
        ))}
        <p className="text-[11px] text-muted-foreground">
          Moderator notices are always delivered. Email and push aren't set up yet.
        </p>
      </section>

      <section className="panel mt-4 space-y-3 p-5">
        <SectionTitle>Blocked and muted</SectionTitle>
        {(data?.blocked ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nobody. Block or mute someone from their profile page.
          </p>
        ) : (
          <ul className="divide-y">
            {data!.blocked.map((b) => (
              <li key={b.username} className="flex items-center gap-3 py-2 text-sm">
                <span className="flex-1">
                  {b.username} <span className="text-xs text-muted-foreground">({b.kind})</span>
                </span>
                <Button
                  size="xs"
                  variant="soft"
                  onClick={() =>
                    setBlock(b.username, "none").then(reload).catch(fail("Couldn't undo that"))
                  }
                >
                  Undo
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel mt-4 space-y-3 p-5">
        <SectionTitle>Your data</SectionTitle>
        <p className="text-sm text-muted-foreground">
          Download everything we hold about your account, or delete the account and everything you
          posted.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="soft"
            onClick={async () => {
              try {
                const json = await downloadMyData();
                const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
                const a = document.createElement("a");
                a.href = url;
                a.download = `kaasu-${me.username}.json`;
                a.click();
                URL.revokeObjectURL(url);
              } catch (e) {
                fail("Couldn't export your data")(e);
              }
            }}
          >
            Download my data
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              if (
                !window.confirm(
                  "Delete your account and everything you posted, commented and saved? This can't be undone.",
                )
              )
                return;
              resetDemo().catch(fail("Couldn't delete your account"));
            }}
          >
            Delete my account
          </Button>
        </div>
      </section>
    </Page>
  );
}
