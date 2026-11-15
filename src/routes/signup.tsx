import { createFileRoute } from "@tanstack/react-router";

import { AuthForm } from "@/components/kaasu/AuthForm";

export const Route = createFileRoute("/signup")({
  head: () => ({ meta: [{ title: "Sign up — Kaasu" }] }),
  component: () => <AuthForm mode="signup" />,
});
