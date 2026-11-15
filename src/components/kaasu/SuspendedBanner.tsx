import { useKaasu } from "@/lib/store";

/** Shown to suspended accounts: they can still read, but writes are refused by the server. */
export function SuspendedBanner() {
  const { me } = useKaasu();
  if (!me.banned) return null;
  return (
    <div role="alert" className="bg-down/15 px-4 py-2 text-center text-sm text-down">
      Your account is suspended. You can read Kaasu, but posting, commenting and voting are turned
      off.
    </div>
  );
}
