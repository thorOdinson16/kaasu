import { createFileRoute } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Page } from "@/components/kaasu/Page";
import { Button } from "@/components/ui/button";
import { plans } from "@/data/pricing";
import { useKaasu } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/pricing")({
  head: () => ({ meta: [{ title: "Pricing — Kaasu" }] }),
  component: Pricing,
});

function Pricing() {
  const [annual, setAnnual] = useState(false);
  const { state, joinWaitlist } = useKaasu();

  return (
    <Page wide>
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
          Join the conversation. Choose your experience.
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The community stays useful and free. Paid plans are proposed pricing hypotheses and are
          not on sale yet.
        </p>
        <div
          className="mt-4 inline-flex rounded-md bg-elevated p-1"
          role="group"
          aria-label="Billing"
        >
          {(["Monthly", "Annual"] as const).map((b) => (
            <Button
              key={b}
              size="sm"
              variant={(b === "Annual") === annual ? "default" : "subtle"}
              onClick={() => setAnnual(b === "Annual")}
              aria-pressed={(b === "Annual") === annual}
            >
              {b}
            </Button>
          ))}
        </div>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {plans.map((p) => {
          const price = annual ? p.annualMonthly : p.monthly;
          const onList = state.waitlist.includes(p.id);
          return (
            <section
              key={p.id}
              className={cn("panel flex flex-col p-5", p.highlight && "border-primary/50")}
            >
              <h2 className="font-display text-lg font-semibold">{p.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{p.blurb}</p>
              <div className="mt-4">
                <span className="num text-3xl font-semibold">₹{price}</span>
                <span className="text-sm text-muted-foreground">/month</span>
                {annual && price > 0 && (
                  <div className="text-[11px] text-muted-foreground">billed annually</div>
                )}
              </div>
              <ul className="mt-4 flex-1 space-y-2 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" /> {f}
                  </li>
                ))}
              </ul>
              {p.id === "free" ? (
                <Button className="mt-5" variant="selected" disabled>
                  You're on Free
                </Button>
              ) : (
                <Button
                  className="mt-5"
                  variant={onList ? "selected" : p.highlight ? "default" : "soft"}
                  onClick={() => {
                    joinWaitlist(p.id);
                    toast.success(`Added to the ${p.name} waitlist`, {
                      description:
                        "Simulated — recorded in the local database. Nothing is charged.",
                    });
                  }}
                >
                  {onList ? "On the waitlist" : "Join waitlist"}
                </Button>
              )}
            </section>
          );
        })}
      </div>
      <p className="mx-auto mt-6 max-w-2xl text-center text-[11px] text-muted-foreground">
        Prices are assumptions to test, not validated willingness to pay. Paid features aren't built
        yet, so the buttons above only record interest in the local database. Paid promotion will
        never distort the organic discussion feed.
      </p>
    </Page>
  );
}
