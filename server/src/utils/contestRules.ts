import { ContestStatus } from "@prisma/client";
import {
  MIN_LIVE_FRACTION_FOR_RATING,
  REGISTRATION_CLOSE_AFTER_START_MINS,
} from "../configs/contestConfig.js";

// ─── contestRules ────────────────────────────────────────────────────────
//
// The contest system's decision rules as pure functions — who may register,
// and what a submit/run request is allowed to become. No prisma, no Redis,
// no clock reads: the caller passes `now`, which keeps every rule testable
// and keeps the (async, DB-backed) wrapper in contestSubmitGate.ts thin.
// The one rule that matters most: the END of a contest is decided by time
// (`now >= endTime`), never by the `status` column, so a late `end` job can
// never extend the window.

const MINUTE_MS = 60 * 1000;

export interface ContestWindow {
  status: ContestStatus;
  startTime: Date;
  endTime: Date;
}

// ── Minutes ───────────────────────────────────────────────────────────────

/** Whole minutes from `start` to `at`, floored (contest convention), never negative. */
export function minutesSinceStart(start: Date, at: Date): number {
  return Math.max(0, Math.floor((at.getTime() - start.getTime()) / MINUTE_MS));
}

// ── Registration ──────────────────────────────────────────────────────────

/** The instant registration closes: a fixed window after the start, never later than the end. */
export function registrationClosesAt(contest: Pick<ContestWindow, "startTime" | "endTime">): Date {
  const closes = contest.startTime.getTime() + REGISTRATION_CLOSE_AFTER_START_MINS * MINUTE_MS;
  return new Date(Math.min(closes, contest.endTime.getTime()));
}

export function isRegistrationOpen(contest: ContestWindow, now: Date): boolean {
  return contest.status !== "ENDED" && now < registrationClosesAt(contest);
}

// ── Submit / run decisions ────────────────────────────────────────────────

export type ContestSubmitMode = "contest" | "practice";

export type ContestRejectionCode =
  | "CONTEST_NOT_STARTED"
  | "CONTEST_ENDED"
  | "NOT_REGISTERED"
  | "PRACTICE_NOT_OPEN"
  | "INVALID_MODE"
  | "PROBLEM_MISMATCH"
  | "COOLDOWN";

export type ContestAccessDecision =
  | { kind: "contest" }
  | { kind: "practice" }
  | {
      kind: "rejected";
      httpStatus: number;
      code: ContestRejectionCode;
      error: string;
      retryAfterSeconds?: number;
    };

const reject = (
  httpStatus: number,
  code: ContestRejectionCode,
  error: string,
): ContestAccessDecision => ({ kind: "rejected", httpStatus, code, error });

export function parseSubmitMode(raw: unknown): ContestSubmitMode | null {
  if (raw === undefined || raw === null || raw === "") return "contest";
  return raw === "contest" || raw === "practice" ? raw : null;
}

/** Has the contest's end moment passed? Time-based on purpose — see the file header. */
export function hasContestEnded(contest: ContestWindow, now: Date): boolean {
  return contest.status === "ENDED" || now >= contest.endTime;
}

/**
 * What a submit request against a contest problem is allowed to become.
 *
 *  - mode "contest": scored, only while the contest is running and the user
 *    is registered. At or after `endTime` it is REJECTED — never silently
 *    downgraded to practice.
 *  - mode "practice": an ordinary, unscored submission, only once the
 *    contest has ended. Open to anyone, registered or not.
 */
export function decideContestSubmit(params: {
  mode: ContestSubmitMode;
  contest: ContestWindow;
  isRegistered: boolean;
  now: Date;
}): ContestAccessDecision {
  const { mode, contest, isRegistered, now } = params;
  const ended = hasContestEnded(contest, now);

  if (mode === "practice") {
    return ended
      ? { kind: "practice" }
      : reject(409, "PRACTICE_NOT_OPEN", "Practice opens once the contest has ended");
  }

  if (contest.status === "SCHEDULED" && !ended) {
    return reject(400, "CONTEST_NOT_STARTED", "This contest hasn't started yet");
  }
  if (ended) {
    return reject(409, "CONTEST_ENDED", "This contest has ended — submissions are no longer accepted");
  }
  if (!isRegistered) {
    return reject(403, "NOT_REGISTERED", "You are not registered for this contest");
  }
  return { kind: "contest" };
}

/**
 * Run (test-case) requests have no mode field — the contest clock alone
 * decides: while it is running the user must be registered, after the end
 * it is open to everyone.
 */
export function decideContestRun(params: {
  contest: ContestWindow;
  isRegistered: boolean;
  now: Date;
}): ContestAccessDecision {
  const { contest, isRegistered, now } = params;
  if (hasContestEnded(contest, now)) return { kind: "practice" };
  if (contest.status === "SCHEDULED") {
    return reject(400, "CONTEST_NOT_STARTED", "This contest hasn't started yet");
  }
  if (!isRegistered) {
    return reject(403, "NOT_REGISTERED", "You are not registered for this contest");
  }
  return { kind: "contest" };
}

// ── Rating fairness ───────────────────────────────────────────────────────

/**
 * The fraction (0–1) of a contest's intended duration during which it was
 * actually LIVE. A contest that started on time is 1; one that an outage
 * only managed to start halfway through is 0.5. Contests from before
 * `startedAt` existed have no recorded start and count as fully live.
 */
export function liveFraction(contest: {
  startTime: Date;
  endTime: Date;
  startedAt: Date | null;
}): number {
  const start = contest.startTime.getTime();
  const end = contest.endTime.getTime();
  const duration = end - start;
  if (duration <= 0) return 0;

  const actualStart = Math.min(Math.max(contest.startedAt?.getTime() ?? start, start), end);
  return (end - actualStart) / duration;
}

/** Ratings are only awarded when the contest ran for enough of its intended window. */
export function isRatingWindowSufficient(contest: {
  startTime: Date;
  endTime: Date;
  startedAt: Date | null;
}): boolean {
  return liveFraction(contest) >= MIN_LIVE_FRACTION_FOR_RATING;
}
