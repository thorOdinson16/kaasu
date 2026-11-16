import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useKaasu } from "@/lib/store";

import { Page } from "./Page";

/** Demo-only sign in: picks a display name stored in the local database. There is no real account. */
export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const { signIn } = useKaasu();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const signup = mode === "signup";

  return (
    <Page className="max-w-md">
      <form
        className="panel space-y-4 p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          const username = name.trim().replace(/\s+/g, "");
          if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
            setError("Use 3–20 letters, numbers or underscores.");
            return;
          }
          try {
            await signIn(username);
          } catch (err) {
            setError(err instanceof Error && err.message ? err.message : "Couldn't sign in.");
            return;
          }
          toast.success(`Signed in as ${username}`, {
            description: "Demo session stored in the local database — there is no real account.",
          });
          void navigate({ to: "/", search: { tab: undefined } });
        }}
      >
        <div>
          <h1 className="font-display text-xl font-bold">
            {signup ? "Create a demo profile" : "Log in to the demo"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kaasu is a prototype. Pick a username and your activity is saved in the local database.
            No email or password is collected.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="username">Username</Label>
          <Input
            id="username"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
            }}
            placeholder="e.g. ValueHunter"
            autoComplete="off"
            autoFocus
            aria-invalid={!!error}
          />
          {error && <p className="text-xs text-down">{error}</p>}
        </div>
        <Button type="submit" className="w-full">
          {signup ? "Create demo profile" : "Continue"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {signup ? "Already have a demo name?" : "New here?"}{" "}
          <Link
            to={signup ? "/login" : "/signup"}
            className="text-info underline underline-offset-2"
          >
            {signup ? "Log in" : "Sign up"}
          </Link>
        </p>
      </form>
    </Page>
  );
}
