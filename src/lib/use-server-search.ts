import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { searchContent } from "./api.functions";

/** Debounced full-text search of discussions and people on the server (min. 2 characters). */
export function useServerSearch(q: string) {
  const text = q.trim();
  const [debounced, setDebounced] = useState(text);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(text), 250);
    return () => window.clearTimeout(t);
  }, [text]);

  const enabled = debounced.length >= 2;
  const { data, isFetching } = useQuery({
    queryKey: ["search", debounced],
    queryFn: () => searchContent({ data: { q: debounced } }),
    enabled,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
  return { remote: enabled ? data : undefined, searching: isFetching && enabled };
}

/** Server people as the same shape the static contributor list uses. */
export const asContributors = (users: { username: string; displayName: string }[]) =>
  users.map((u) => ({
    username: u.username,
    displayName: u.displayName,
    interests: [] as string[],
  }));
