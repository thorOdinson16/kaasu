import { Link } from "@tanstack/react-router";

import { useKaasu } from "@/lib/store";

import { KaasuMark } from "./Logo";

export function Footer() {
  const { authMode } = useKaasu();
  return (
    <footer className="mt-12 border-t bg-surface">
      <div className="mx-auto grid max-w-[1440px] gap-8 px-4 py-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <KaasuMark />
            <span className="font-display text-lg font-bold tracking-[0.14em]">KAASU</span>
          </div>
          <p className="mt-3 font-display text-sm font-semibold">The Heart of Markets.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Every market. Every perspective. One community.
          </p>
          <p className="mt-4 max-w-sm text-xs leading-relaxed text-muted-foreground">
            {authMode === "supabase"
              ? "Early access. Market prices are delayed Yahoo Finance quotes (unofficial) where shown, and the news explainers and member counts are illustrative. "
              : "Prototype. Posts, users, news and counts are illustrative demo content, and market prices are delayed Yahoo Finance quotes (unofficial) where shown. Activity is stored in a local database. "}
            Nothing on Kaasu is investment advice; community opinions are not verified and popular
            views are not necessarily correct.
          </p>
        </div>
        <FooterCol
          title="Explore"
          links={[
            ["Home", "/"],
            ["Discover", "/discover"],
            ["Communities", "/communities"],
            ["Markets", "/markets"],
            ["News", "/news"],
            ["Research", "/research"],
          ]}
        />
        <FooterCol
          title="Product"
          links={[
            ["Both Sides of the Market", "/both-sides"],
            ["Pricing", "/pricing"],
            ["About & pitch", "/about"],
          ]}
        />
        <FooterCol
          title="Trust"
          links={[
            ["Community guidelines", "/guidelines"],
            ["Disclosures & risk", "/guidelines"],
            ["Terms of Service", "/terms"],
            ["Privacy Policy", "/privacy"],
          ]}
        />
      </div>
    </footer>
  );
}

function FooterCol({
  title,
  links,
}: {
  title: string;
  links: [
    string,
    (
      | "/"
      | "/discover"
      | "/communities"
      | "/markets"
      | "/news"
      | "/research"
      | "/both-sides"
      | "/pricing"
      | "/about"
      | "/guidelines"
      | "/terms"
      | "/privacy"
    ),
  ][];
}) {
  return (
    <div>
      <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </div>
      <ul className="space-y-2 text-sm">
        {links.map(([label, to]) => (
          <li key={label}>
            <Link to={to} className="text-muted-foreground hover:text-foreground">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
