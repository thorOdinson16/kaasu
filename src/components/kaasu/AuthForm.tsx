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
  const { authMode } = useKaasu();
  return authMode === "supabase" ? <AccountForm mode={mode} /> : <DemoForm mode={mode} />;
}

/** Real accounts: email and password, with a confirmation email on sign-up. */
function AccountForm({ mode }: { mode: "login" | "signup" }) {
  const { signUp, signInWithEmail } = useKaasu();
  const navigate = useNavigate();
  const signup = mode === "signup";
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const failed =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("confirm") === "failed";

  if (sent) {
    return (
      <Page className="max-w-md">
        <div className="panel space-y-3 p-6" role="status">
          <h1 className="font-display text-xl font-bold">Check your inbox</h1>
          <p className="text-sm text-muted-foreground">
            We sent a confirmation link to <span className="text-foreground">{email}</span>. Open it
            to finish creating your account. It signs you in. Next time, log in with your email and
            password.
          </p>
          <p className="text-xs text-muted-foreground">
            Nothing arrived? Check your spam folder, or try again in a few minutes.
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
            if (signup) {
              await signUp(username.trim(), email.trim(), password);
              setSent(true);
            } else {
              await signInWithEmail(email.trim(), password);
              toast.success("Signed in");
              void navigate({ to: "/", search: { tab: undefined } });
            }
          } catch (err) {
            setError(err instanceof Error && err.message ? err.message : "Something went wrong.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <div>
          <h1 className="font-display text-xl font-bold">
            {signup ? "Create your account" : "Log in"}
          </h1>
          {failed && !signup && (
            <p className="mt-1 text-sm text-down" role="alert">
              That confirmation link has expired or was already used. Log in, or sign up again.
            </p>
          )}
          <p className="mt-1 text-sm text-muted-foreground">
            Nothing on Kaasu is investment advice. We use your email only for your account.
          </p>
        </div>
        {signup && (
          <div className="space-y-1.5">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. ValueHunter"
              autoComplete="username"
              required
              minLength={3}
              maxLength={24}
            />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">{signup ? "Email" : "Email or username"}</Label>
          <Input
            id="email"
            type={signup ? "email" : "text"}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete={signup ? "email" : "username"}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={signup ? "new-password" : "current-password"}
            required
            minLength={signup ? 8 : 1}
          />
          {signup && <p className="text-xs text-muted-foreground">At least 8 characters.</p>}
          {!signup && (
            <p className="text-xs">
              <Link to="/forgot-password" className="text-info underline underline-offset-2">
                Forgot your password?
              </Link>
            </p>
          )}
        </div>
        {error && (
          <p className="text-sm text-down" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Please wait…" : signup ? "Create account" : "Log in"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {signup ? "Already have an account?" : "New here?"}{" "}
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

function DemoForm({ mode }: { mode: "login" | "signup" }) {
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
