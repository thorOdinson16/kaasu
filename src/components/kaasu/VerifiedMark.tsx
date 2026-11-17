import { BadgeCheck } from "lucide-react";

/** Shown next to people an operator has verified; the note says on what basis. */
export function VerifiedMark({ note }: { note?: string | undefined }) {
  if (!note) return null;
  return (
    <span
      className="inline-flex items-center gap-0.5 rounded bg-primary/10 px-1 text-[10px] font-semibold text-primary"
      title={`Verified contributor: ${note}`}
    >
      <BadgeCheck className="size-3" aria-hidden /> Verified
      <span className="sr-only">: {note}</span>
    </span>
  );
}
