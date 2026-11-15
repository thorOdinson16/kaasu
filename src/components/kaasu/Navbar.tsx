import { Link, useRouterState } from "@tanstack/react-router";
import { LogOut, Menu, PenSquare, Search, Settings, ShieldCheck, User } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { communityBySlug } from "@/data/communities";
import { companyBySymbol } from "@/data/companies";
import { instrumentById } from "@/data/instruments";
import { useKaasu, type ComposerPrefill } from "@/lib/store";

import { UserAvatar } from "./Identity";
import { KaasuLogo } from "./Logo";
import { LeftSidebar } from "./LeftSidebar";
import { NotificationPanel } from "./NotificationPanel";

const NAV = [
  { label: "Home", to: "/" },
  { label: "Discover", to: "/discover" },
  { label: "Markets", to: "/markets" },
  { label: "Communities", to: "/communities" },
  { label: "News", to: "/news" },
  { label: "Research", to: "/research" },
] as const;

function composerContext(path: string): ComposerPrefill {
  const [, kind, raw] = path.split("/");
  const id = raw ? decodeURIComponent(raw) : "";
  if (kind === "community" && communityBySlug(id)) return { community: id };
  if (kind === "stock") {
    const c = companyBySymbol(id);
    if (c) return { companies: [c.symbol], community: c.community };
  }
  if (kind === "markets") {
    const i = instrumentById(id);
    if (i) return { instruments: [i.id], community: i.community };
  }
  return {};
}

export function Navbar() {
  const { setSearchOpen, openComposer: open, state, signOut, me } = useKaasu();
  const path = useRouterState({ select: (s) => s.location.pathname });
  // Start a post in the context you're browsing: this community, company or market.
  const openComposer = () => open(composerContext(path));
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="flex h-14 items-center gap-3 border-b bg-background/95 px-3 backdrop-blur sm:px-4">
      <Button
        variant="subtle"
        size="icon"
        className="lg:hidden"
        aria-label="Open menu"
        onClick={() => setMenuOpen(true)}
      >
        <Menu className="size-5" />
      </Button>
      <KaasuLogo />

      <nav aria-label="Primary" className="ml-4 hidden items-center gap-0.5 xl:flex">
        {NAV.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            activeOptions={{ exact: n.to === "/", includeSearch: false }}
            activeProps={{ className: "bg-elevated text-foreground font-medium" }}
          >
            {n.label}
          </Link>
        ))}
      </nav>

      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        className="ml-auto hidden h-9 w-full max-w-sm items-center gap-2 rounded-md border bg-surface px-3 text-sm text-muted-foreground transition-colors hover:border-primary/50 md:flex xl:ml-4"
      >
        <Search className="size-4" />
        <span className="flex-1 truncate text-left">Search companies, communities, topics…</span>
        <kbd className="num rounded border bg-elevated px-1.5 text-[10px]">Ctrl K</kbd>
      </button>

      <div className="ml-auto flex items-center gap-1 md:ml-2">
        <Button
          variant="subtle"
          size="icon"
          className="md:hidden"
          aria-label="Search"
          onClick={() => setSearchOpen(true)}
        >
          <Search className="size-5" />
        </Button>
        <Button size="sm" className="hidden sm:inline-flex" onClick={() => openComposer()}>
          <PenSquare /> Create Post
        </Button>
        <NotificationPanel />
        {state.user ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="subtle" size="icon" aria-label="Account menu">
                <UserAvatar username={state.user.username} className="size-7" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>
                {state.user.username}
                <div className="text-[11px] font-normal text-muted-foreground">Demo session</div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/profile/$username" params={{ username: state.user.username }}>
                  <User /> Profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/settings">
                  <Settings /> Settings
                </Link>
              </DropdownMenuItem>
              {me.isModerator && (
                <DropdownMenuItem asChild>
                  <Link to="/moderation">
                    <ShieldCheck /> Moderation
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={signOut}>
                <LogOut /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <>
            <Button variant="subtle" size="sm" className="hidden sm:inline-flex" asChild>
              <Link to="/login">Log in</Link>
            </Button>
            <Button variant="soft" size="sm" asChild>
              <Link to="/signup">Sign up</Link>
            </Button>
          </>
        )}
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-80 overflow-y-auto bg-surface p-4">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <div className="mb-4">
            <KaasuLogo />
          </div>
          <div className="mb-5 grid grid-cols-2 gap-1">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                onClick={() => setMenuOpen(false)}
                className="rounded-md bg-card px-3 py-2 text-sm hover:bg-elevated"
              >
                {n.label}
              </Link>
            ))}
            <Link
              to="/pricing"
              onClick={() => setMenuOpen(false)}
              className="rounded-md bg-card px-3 py-2 text-sm hover:bg-elevated"
            >
              Pricing
            </Link>
            <Link
              to="/about"
              onClick={() => setMenuOpen(false)}
              className="rounded-md bg-card px-3 py-2 text-sm hover:bg-elevated"
            >
              About
            </Link>
          </div>
          <Button
            className="mb-5 w-full"
            onClick={() => {
              setMenuOpen(false);
              openComposer();
            }}
          >
            <PenSquare /> Create Post
          </Button>
          <LeftSidebar onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>
    </header>
  );
}
