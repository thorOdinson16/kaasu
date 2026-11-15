import { Link } from "@tanstack/react-router";

import { cn } from "@/lib/utils";

/** K-mark: a spine, a rising market arm and a second arm, joined by community nodes. */
export function KaasuMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8", className)}>
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="8"
        className="fill-primary/12 stroke-primary/40"
        strokeWidth="1"
      />
      <g className="stroke-primary" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M10 7.5v17" strokeWidth="3" />
        <path d="M10 17.5 14.5 13.5 17.5 15.5 22.5 8.5" strokeWidth="2.4" />
        <path d="M14.5 17.5 22.5 24" strokeWidth="2.4" className="stroke-info" />
      </g>
      <circle cx="22.5" cy="8.5" r="2.3" className="fill-primary" />
      <circle cx="22.5" cy="24" r="2.3" className="fill-info" />
      <circle cx="10" cy="17.5" r="1.9" className="fill-foreground" />
    </svg>
  );
}

export function KaasuLogo({ showTagline = true }: { showTagline?: boolean }) {
  return (
    <Link
      to="/"
      search={{ tab: undefined }}
      className="flex items-center gap-2.5"
      aria-label="Kaasu home"
    >
      <KaasuMark />
      <span className="flex flex-col leading-none">
        <span className="font-display text-[19px] font-bold tracking-[0.14em]">KAASU</span>
        {showTagline && (
          <span className="mt-1 hidden text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground sm:block">
            The Heart of Markets
          </span>
        )}
      </span>
    </Link>
  );
}
