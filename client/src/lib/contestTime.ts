import type { ContestStatus } from "@/features/contestStore";

// ─── contestTime ─────────────────────────────────────────────────────────
// Contest times travel from the server as UTC ISO strings and are shown in
// each viewer's OWN timezone — the browser does the conversion. The
// timezone abbreviation is always included so nobody has to guess which
// clock a time is on (the schedule itself is defined in IST on the server).

/** `13 Oct 2026, 7:00 PM IST` — the viewer's local timezone, labelled. */
export function formatContestTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

/**
 * Registration is open until the server-provided cutoff (a short window
 * after the contest starts), and never once the contest has ended. The
 * server enforces the same rule; this only decides which button to show.
 */
export function isRegistrationOpen(
  contest: { status: ContestStatus; registrationClosesAt: string },
  now: number = Date.now(),
): boolean {
  return (
    contest.status !== "ENDED" &&
    now < new Date(contest.registrationClosesAt).getTime()
  );
}
