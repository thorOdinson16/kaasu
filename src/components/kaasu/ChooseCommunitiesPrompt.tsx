import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useKaasu } from "@/lib/store";

const KEY = "kaasu.choose-communities.dismissed";

/**
 * Nudges people who haven't joined any community. It appears only after the page has mounted
 * (so the server HTML never differs) and remembers a dismissal on this device.
 */
export function ChooseCommunitiesPrompt() {
  const { state } = useKaasu();
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      setShow(localStorage.getItem(KEY) !== "1");
    } catch {
      setShow(true);
    }
  }, []);

  if (!show || state.joined.length > 0) return null;
  return (
    <div className="panel mb-4 flex items-start gap-3 p-4" role="region" aria-label="Personalise">
      <div className="min-w-0 flex-1">
        <div className="font-display font-semibold">Make this feed yours</div>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Choose the communities you want to follow and your feed leans toward them.
        </p>
        <Button size="sm" className="mt-3" asChild>
          <Link to="/welcome">Choose communities</Link>
        </Button>
      </div>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Dismiss"
        onClick={() => {
          setShow(false);
          try {
            localStorage.setItem(KEY, "1");
          } catch {
            /* private mode: it just comes back next visit */
          }
        }}
      >
        <X />
      </Button>
    </div>
  );
}
