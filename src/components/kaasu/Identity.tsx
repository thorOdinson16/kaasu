import {
  Activity,
  Bitcoin,
  BookOpen,
  ChartCandlestick,
  Cpu,
  Flag,
  Gem,
  Globe,
  GraduationCap,
  Landmark,
  Repeat,
  Rocket,
  Scale,
  ScanSearch,
  type LucideIcon,
} from "lucide-react";
import { useState, type CSSProperties } from "react";

import { communityBySlug } from "@/data/communities";
import { companyBySymbol } from "@/data/companies";
import { userByName } from "@/data/users";
import type { CommunityIcon as IconKey } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS: Record<IconKey, LucideIcon> = {
  flag: Flag,
  candles: ChartCandlestick,
  search: ScanSearch,
  globe: Globe,
  landmark: Landmark,
  cpu: Cpu,
  rocket: Rocket,
  gem: Gem,
  scale: Scale,
  bitcoin: Bitcoin,
  repeat: Repeat,
  graduation: GraduationCap,
  book: BookOpen,
  activity: Activity,
};

export const hueStyle = (hue: number) => ({ "--hue": hue }) as CSSProperties;

export function CommunityIcon({ slug, className }: { slug: string; className?: string }) {
  const c = communityBySlug(slug);
  const Icon = c ? ICONS[c.icon] : Flag;
  return (
    <span
      style={hueStyle(c?.hue ?? 166)}
      className={cn(
        "tint inline-flex size-6 shrink-0 items-center justify-center rounded-md",
        className,
      )}
    >
      <Icon className="size-[60%]" strokeWidth={2.2} />
    </span>
  );
}

function hashHue(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

export function UserAvatar({ username, className }: { username: string; className?: string }) {
  const u = userByName(username);
  // Real (non-seeded, non-guest) people may have uploaded a picture; fall back to initials.
  const [noPicture, setNoPicture] = useState(false);
  const mayHavePicture = !u && !username.startsWith("guest-") && !noPicture;
  const hue = u?.hue ?? hashHue(username);
  const initials = (u?.displayName ?? username)
    .split(/[\s_]+|(?=[A-Z])/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span
      style={hueStyle(hue)}
      className={cn(
        "tint relative inline-flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full font-display text-[10px] font-bold",
        className,
      )}
      aria-hidden="true"
    >
      {initials}
      {mayHavePicture && (
        <img
          src={`/api/avatar/${encodeURIComponent(username)}`}
          alt=""
          loading="lazy"
          className="absolute inset-0 size-full object-cover"
          onError={() => setNoPicture(true)}
        />
      )}
    </span>
  );
}

export function CompanyLogo({ symbol, className }: { symbol: string; className?: string }) {
  const c = companyBySymbol(symbol);
  return (
    <span
      style={hueStyle(c?.hue ?? 200)}
      className={cn(
        "tint inline-flex size-9 shrink-0 items-center justify-center rounded-md font-display text-xs font-bold tracking-wide",
        className,
      )}
      aria-hidden="true"
    >
      {(c?.name ?? symbol).slice(0, 2).toUpperCase()}
    </span>
  );
}
