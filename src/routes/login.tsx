import { createFileRoute } from "@tanstack/react-router";

import { AuthForm } from "@/components/kaasu/AuthForm";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Log in — Kaasu" }] }),
  component: () => <AuthForm mode="login" />,
});
