// Proposed pricing hypotheses — not validated willingness-to-pay. Edit here to reconfigure.
export interface Plan {
  id: "free" | "plus" | "pro";
  name: string;
  monthly: number;
  /** annual price per month, shown when the annual toggle is on */
  annualMonthly: number;
  blurb: string;
  features: string[];
  highlight?: boolean;
}

export const plans: Plan[] = [
  {
    id: "free",
    name: "Kaasu Free",
    monthly: 0,
    annualMonthly: 0,
    blurb: "The full community. Always free.",
    features: [
      "Read public discussions",
      "Join communities",
      "Create posts",
      "Comment and vote",
      "Follow companies",
      "Follow contributors",
      "Save discussions",
      "Access basic market context",
    ],
  },
  {
    id: "plus",
    name: "Kaasu Plus",
    monthly: 199,
    annualMonthly: 166,
    blurb: "Sharper discovery for regular readers.",
    highlight: true,
    features: [
      "Everything in Free",
      "Advanced discussion search",
      "Personalised market discovery",
      "Research collections",
      "Advanced company comparisons",
      "Custom discussion alerts",
      "Historical thesis tracking",
      "Enhanced research discovery",
    ],
  },
  {
    id: "pro",
    name: "Kaasu Pro",
    monthly: 599,
    annualMonthly: 499,
    blurb: "A research workspace for serious contributors.",
    features: [
      "Everything in Plus",
      "Advanced research workspace",
      "Extended discussion archive",
      "Advanced cross-market discovery",
      "Research export",
      "Advanced filters",
      "Contributor analytics",
      "Professional research organisation tools",
    ],
  },
];
