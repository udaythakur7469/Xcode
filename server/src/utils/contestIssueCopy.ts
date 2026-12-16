import type { ContestIssueKind } from "../services/contestIssueService.js";

// ─── contestIssueCopy ────────────────────────────────────────────────────
//
// The operator-facing wording for every kind of contest issue: a short
// title and the first thing to check. Shared by the daily digest
// (contestDigestService.ts) and the immediate critical alert
// (contestAlertService.ts) so both emails always describe an issue the
// same way.

export const ISSUE_COPY: Record<ContestIssueKind, { title: string; nextStep: string }> = {
  SETTLEMENT_FAILED: {
    title: "Settlement failed",
    nextStep:
      "The reconciler retries settlement automatically. If this stays open, check the server logs for the contest's settle job and the database for the error it raised.",
  },
  SETTLEMENT_STUCK: {
    title: "Settlement is taking too long",
    nextStep:
      "Ratings and results aren't final yet. Check that the contest worker is running and that the contest-lifecycle queue isn't backed up.",
  },
  DRAIN_TIMEOUT: {
    title: "Settled with submissions still queued",
    nextStep:
      "Some submissions were still unprocessed when settlement ran. Check the stats queue for stuck jobs; affected users' standings may be slightly off.",
  },
  LIFECYCLE_LATE: {
    title: "A contest transition ran late",
    nextStep:
      "The reconciler corrected it. If this recurs, check Redis health and whether the worker process restarted around that time.",
  },
  LIFECYCLE_FAILED: {
    title: "A lifecycle step failed",
    nextStep:
      "The reconciler will retry the step from the database. If it stays open, look at the failing stage in the server logs.",
  },
  GENERATION_FAILED: {
    title: "Contest creation failed",
    nextStep: "Check the server logs for the error. The scheduler retries every five minutes.",
  },
  EMPTY_PROBLEM_POOL: {
    title: "No problems available for a contest",
    nextStep:
      "The contest was not created. Add more problems of the missing difficulty — the scheduler will create it on its next run.",
  },
  SHORT_PROBLEM_POOL: {
    title: "Contest created with fewer problems than planned",
    nextStep: "Add more problems to the bank so future contests reach their full size.",
  },
  UNRATED_SHORT_WINDOW: {
    title: "Contest left unrated after an outage",
    nextStep:
      "The contest was live for less than half its intended window, so no ratings changed. Check what caused the outage.",
  },
  EMAIL_FAILED: {
    title: "Contest emails failed to send",
    nextStep: "Check the mail provider's status and credentials. Failed emails retry automatically before being recorded here.",
  },
};

export const FALLBACK_COPY = { title: "Contest issue", nextStep: "Check the server logs for details." };
