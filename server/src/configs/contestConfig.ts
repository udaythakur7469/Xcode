import { ContestType } from "@prisma/client";

// ─── contestConfig ───────────────────────────────────────────────────────
//
// Every number the contest system's behaviour depends on lives here — the
// envelopes, the weekly schedule, the scoring constants, the timing windows
// and the rate/caching knobs. Nothing else in the contest code hardcodes a
// duration, a threshold or a time of day, so retiming a contest or tuning a
// window is a one-line change in this file.

// ── Problem envelopes ─────────────────────────────────────────────────────
// { easy, medium, hard } problem counts and total duration per contest type.
export const CONTEST_ENVELOPES: Record<
  ContestType,
  { easy: number; medium: number; hard: number; durationMins: number; ratingWeight: number }
> = {
  DAILY: { easy: 3, medium: 2, hard: 0, durationMins: 45, ratingWeight: 0.4 },
  WEEKLY: { easy: 3, medium: 4, hard: 2, durationMins: 90, ratingWeight: 1.0 },
  BIWEEKLY: { easy: 4, medium: 6, hard: 3, durationMins: 120, ratingWeight: 1.2 },
  MONTHLY: { easy: 5, medium: 8, hard: 4, durationMins: 180, ratingWeight: 1.5 },
};

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type ContestDifficulty = (typeof DIFFICULTIES)[number];

export const POINTS_BY_DIFFICULTY: Record<ContestDifficulty, number> = {
  easy: 100,
  medium: 300,
  hard: 600,
};

export const PROBLEM_LABELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

// ── Schedule (all wall-clock times are IST, UTC+05:30, no DST) ───────────
// weekday: 0 = Sunday ... 6 = Saturday.
export const IST_OFFSET_MINS = 330;

export const CONTEST_SCHEDULE = {
  // Every day at 7:00 PM IST.
  DAILY: { hour: 19, minute: 0 },
  // Every Saturday at 9:00 PM IST.
  WEEKLY: { weekday: 6, hour: 21, minute: 0 },
  // Every second Wednesday at 9:00 PM IST, counted from the anchor date
  // (an arbitrary Wednesday — every occurrence is N * 14 days after it).
  BIWEEKLY: { weekday: 3, hour: 21, minute: 0, anchorIstDate: "2024-01-03" },
  // The first Sunday of every month at 8:00 PM IST.
  MONTHLY: { weekday: 0, hour: 20, minute: 0 },
} as const;

// ── Lifecycle ─────────────────────────────────────────────────────────────
export const MIDPOINT_FRACTION = 0.5;
export const FREEZE_FRACTION = 0.75;

// Registration closes this long after the contest starts.
export const REGISTRATION_CLOSE_AFTER_START_MINS = 10;

// Settlement runs this long after endTime, then waits (up to the cap) for
// any contest submission still in the stats queue before computing ratings.
export const SETTLEMENT_GRACE_MS = 60 * 1000;
export const SETTLEMENT_DRAIN_CAP_MS = 5 * 60 * 1000;
export const SETTLEMENT_DRAIN_POLL_MS = 5 * 1000;

// A contest that was LIVE for less than this fraction of its intended
// duration (an outage cut it short) is left unrated.
export const MIN_LIVE_FRACTION_FOR_RATING = 0.5;

// How long a contest can sit past a lifecycle timestamp before the
// reconciler reports it, and how long past settlement before it counts as
// stuck. Normal 30s reconciler polling never trips either.
export const LIFECYCLE_LATE_THRESHOLD_MS = 2 * 60 * 1000;
export const SETTLEMENT_STUCK_AFTER_MS =
  SETTLEMENT_GRACE_MS + SETTLEMENT_DRAIN_CAP_MS + 5 * 60 * 1000;

// ENDED contests older than this are never picked up by the reconciler for
// settlement — a safety net so historical contests can't be re-processed.
export const SETTLEMENT_RECONCILE_WINDOW_MS = 48 * 60 * 60 * 1000;

export const RECONCILER_INTERVAL_MS = 30 * 1000;

// ── Scoring ───────────────────────────────────────────────────────────────
export const WRONG_SUBMISSION_PENALTY_MINS = 10;

// ── Live ranks ────────────────────────────────────────────────────────────
// A burst of accepted submissions collapses into one rank refresh per
// bucket of this size.
export const RANK_REFRESH_DELAY_MS = 1500;
export const RANK_REFRESH_BUCKET_MS = 2000;
export const TOP_BROADCAST_SIZE = 10;

// ── Submit protection ─────────────────────────────────────────────────────
export const CONTEST_SUBMIT_COOLDOWN_SECONDS = 5;

// ── Sockets ───────────────────────────────────────────────────────────────
export const MAX_CONTEST_ROOMS_PER_SOCKET = 3;

// ── Leaderboard caching (seconds) ─────────────────────────────────────────
export const LEADERBOARD_TTL_LIVE_SECONDS = 3;
export const LEADERBOARD_TTL_FROZEN_SECONDS = 300;
export const LEADERBOARD_TTL_ENDED_SECONDS = 60;

// ── AI chat guard ─────────────────────────────────────────────────────────
export const CHAT_GUARD_CACHE_SECONDS = 30;

// ── Emails ────────────────────────────────────────────────────────────────
export const REMINDER_LEAD_MS = 30 * 60 * 1000;
export const EMAIL_SEND_LIMIT = { max: 5, duration: 1000 } as const;

// Daily digest — midnight IST, every day.
export const DIGEST_CRON = "0 0 * * *";
export const DIGEST_TIMEZONE = "Asia/Kolkata";
export const DIGEST_WINDOW_MS = 24 * 60 * 60 * 1000;
export const DIGEST_MAX_ISSUES = 50;

// ── Feature flags / environment ──────────────────────────────────────────
// Read lazily (not at import time) so dotenv has always run by then.
export const isContestUserEmailEnabled = (): boolean =>
  process.env.CONTEST_USER_EMAILS_ENABLED !== "false";

export const getContestAlertEmail = (): string | undefined =>
  process.env.CONTEST_ALERT_EMAIL || undefined;
