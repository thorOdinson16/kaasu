import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { Page } from "@/components/kaasu/Page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestReset } from "@/lib/api.functions";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [{ title: "Reset your password — Kaasu" }] }),
  component: ForgotPassword,
});

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const expired =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("expired") === "1";

  if (sent) {
    return (
      <Page className="max-w-md">
        <div className="panel space-y-3 p-6" role="status">
          <h1 className="font-display text-xl font-bold">Check your inbox</h1>
          <p className="text-sm text-muted-foreground">
            If an account uses <span className="text-foreground">{email}</span>, we sent a link to
            choose a new password. It works once and expires soon.
          </p>
        </div>
      </Page>
    );
  }
  return (
    <Page className="max-w-md">
      <form
        className="panel space-y-4 p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          setBusy(true);
          try {
            await requestReset({ data: { email: email.trim() } });
            setSent(true);
          } catch (err) {
            setError(err instanceof Error && err.message ? err.message : "Something went wrong.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <h1 className="font-display text-xl font-bold">Reset your password</h1>
        {expired && (
          <p className="text-sm text-down" role="alert">
            That link has expired or was already used. Request a new one.
          </p>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        {error && (
          <p className="text-sm text-down" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Please wait…" : "Email me a reset link"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          <Link to="/login" className="text-info underline underline-offset-2">
            Back to log in
          </Link>
        </p>
      </form>
    </Page>
  );
}
