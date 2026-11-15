import type { DemoNotification } from "@/lib/types";
import { hoursAgo } from "@/lib/time";

// Local demo notifications from fictional contributors — no real users involved.
export const seedNotifications: DemoNotification[] = [
  {
    id: "nt1",
    kind: "reply",
    text: "PatientTeacher replied in “How bond yields influence valuations”",
    createdAt: hoursAgo(0.5),
    to: { kind: "discussion", id: "p6" },
  },
  {
    id: "nt2",
    kind: "company",
    text: "Reliance Industries has a new discussion: “Biggest growth driver over three years?”",
    createdAt: hoursAgo(3),
    to: { kind: "discussion", id: "p2" },
  },
  {
    id: "nt3",
    kind: "community",
    text: "Trending in Indian Markets: “Is the Indian market becoming too expensive?”",
    createdAt: hoursAgo(2),
    to: { kind: "discussion", id: "p1" },
  },
  {
    id: "nt4",
    kind: "research",
    text: "BankAnalyst published research: “Bear case: deposit mobilisation”",
    createdAt: hoursAgo(20),
    to: { kind: "discussion", id: "p11" },
  },
  {
    id: "nt5",
    kind: "upvote",
    text: "Your saved thread “RBI policy day checklist” is gaining traction",
    createdAt: hoursAgo(9),
    to: { kind: "discussion", id: "p8" },
  },
  {
    id: "nt6",
    kind: "system",
    text: "Welcome to Kaasu. This is a prototype — activity is saved in a local database.",
    createdAt: hoursAgo(30),
    to: { kind: "community", id: "finance-education" },
  },
];
