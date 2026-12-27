import { useEffect, useState } from "react";
import { type ClubSummary, type CurrentUser, fetchClubs } from "../lib/api";
import { cn } from "../lib/utils";

/**
 * Who a new link is for. With one club it's the club, so its links don't end up in one officer's
 * account by accident. With several the officer has to choose, because a link can't be moved out
 * of a club that others have joined.
 */
export function useLinkOwner(user: CurrentUser | null | undefined, preferredSlug?: string | null) {
  /** Null while they load. */
  const [clubs, setClubs] = useState<ClubSummary[] | null>(null);
  const [choice, setChoice] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    fetchClubs()
      .then(setClubs)
      .catch(() => setClubs([]));
  }, [user]);

  const preferred =
    clubs?.find((c) => c.slug === preferredSlug) ?? (clubs?.length === 1 ? clubs[0] : undefined);
  /** The club's id, "" for just the officer, or null when they still have to choose. */
  const clubId = choice ?? preferred?.id ?? (clubs?.length ? null : "");
  return { clubs, clubId, setClubId: setChoice };
}

export const CHOOSE_OWNER = "Choose who this link is for: a club, or just you.";

/** The choice itself. Shows nothing for someone without a club. */
export function LinkOwnerSelect({
  clubs,
  clubId,
  setClubId,
  className,
}: ReturnType<typeof useLinkOwner> & { className?: string }) {
  if (!clubs?.length) return null;
  const club = clubs.find((c) => c.id === clubId);
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor="link-owner" className="block text-sm font-medium text-gray-700">
        Who is this link for?
      </label>
      <select
        id="link-owner"
        value={clubId ?? "choose"}
        onChange={(e) => setClubId(e.target.value)}
        aria-describedby="link-owner-help"
        className="border-input focus-visible:ring-ring block h-11 w-full rounded-md border bg-white px-3 text-base focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        {clubId === null && (
          <option value="choose" disabled>
            Choose…
          </option>
        )}
        {clubs.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
        <option value="">Just me</option>
      </select>
      <p id="link-owner-help" className="text-sm text-gray-500">
        {club
          ? "All the club's officers can change it, and it stays with the club when officers change."
          : clubId === ""
            ? "Only you can change it. You can give it to a club later."
            : "A club's officers look after its links together."}
      </p>
    </div>
  );
}
