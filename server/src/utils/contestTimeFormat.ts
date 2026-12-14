// ─── contestTimeFormat ───────────────────────────────────────────────────
//
// Human-readable timestamps for emails and alerts. Contest times are always
// shown in IST (the schedule's timezone) and, in operator-facing alerts,
// UTC as well — the client app shows each viewer their own local time.

const istFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const istTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const istDayFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const utcFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** `13 Oct 2026, 7:00 pm IST` */
export const formatIST = (date: Date): string => `${istFormatter.format(date)} IST`;

/** `7:00 pm IST` */
export const formatISTTime = (date: Date): string => `${istTimeFormatter.format(date)} IST`;

/** `Tuesday, 13 October 2026` */
export const formatISTDay = (date: Date): string => istDayFormatter.format(date);

/** `13 Oct 2026, 13:30 UTC` */
export const formatUTC = (date: Date): string => `${utcFormatter.format(date)} UTC`;

/** `45 minutes`, `1 hour 30 minutes`, `3 hours` */
export const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} hour${hours === 1 ? "" : "s"}`);
  if (mins > 0) parts.push(`${mins} minute${mins === 1 ? "" : "s"}`);
  return parts.join(" ") || "0 minutes";
};
