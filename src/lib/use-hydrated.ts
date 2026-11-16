import { useEffect, useState } from "react";

/**
 * False for a component's first render (on the server and while it hydrates), true after it mounts.
 *
 * Query data lives in a cache shared by the whole page. React hydrates parts of the page at
 * different times, so one component can fetch and fill the cache before another component has
 * hydrated; the second then renders live numbers where the server HTML had placeholders, which
 * is a hydration mismatch. Components that read shared query data gate it on this flag so their
 * first render always matches the server's.
 */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
