import { ContestIssueSeverity, Prisma } from "@prisma/client";
import prisma from "../configs/db.js";
import logger from "../configs/loggerConfig.js";
import { alertCriticalContestIssue } from "./contestAlertService.js";

// ─── contestIssueService ─────────────────────────────────────────────────
//
// The contest system's problem ledger. Anything that goes wrong (or had to
// be healed) is recorded here instead of being emailed immediately — the
// daily digest (contestDigestService.ts) reads it back out. Repeats of the
// same issue fold into one row, and an issue the system heals by itself is
// stamped resolved so the digest can tell "fixed itself" from "still open".
//
// Reporting is deliberately fire-and-forget: reportContestIssue never
// throws, so a failure to record a problem can never become a second
// problem inside contest code.
//
// The one exception to "wait for the digest": a CRITICAL issue the system
// hasn't handled is also emailed to the operator right away, once per
// issue row — see contestAlertService.ts.

export type ContestIssueKind =
  | "SETTLEMENT_FAILED"
  | "SETTLEMENT_STUCK"
  | "DRAIN_TIMEOUT"
  | "LIFECYCLE_LATE"
  | "LIFECYCLE_FAILED"
  | "GENERATION_FAILED"
  | "EMPTY_PROBLEM_POOL"
  | "SHORT_PROBLEM_POOL"
  | "UNRATED_SHORT_WINDOW"
  | "EMAIL_FAILED";

export interface ReportContestIssueParams {
  kind: ContestIssueKind;
  severity: ContestIssueSeverity;
  contestId?: number;
  message: string;
  details?: Record<string, unknown>;
  // Distinguishes issues of the same kind that aren't about a specific
  // contest — e.g. an empty pool for DAILY vs. for WEEKLY.
  scope?: string;
  // True when the system already took the corrective action by the time it
  // reports (e.g. the reconciler started a late contest) — the issue is
  // recorded as handled rather than open.
  handled?: boolean;
}

/** What "the same issue" means: same kind, same contest (or both global), same scope. */
export const fingerprintFor = (kind: ContestIssueKind, contestId?: number, scope?: string): string =>
  `${kind}:${contestId ?? "global"}${scope ? `:${scope}` : ""}`;

export async function reportContestIssue(params: ReportContestIssueParams): Promise<void> {
  const {
    kind,
    severity,
    contestId,
    message,
    details,
    scope,
    handled = false,
  } = params;
  const fingerprint = fingerprintFor(kind, contestId, scope);
  const now = new Date();
  const detailsJson = details ? (details as Prisma.InputJsonValue) : undefined;

  const log = severity === "CRITICAL" ? logger.error : logger.warn;
  log(
    `[contestIssue] ${kind}${contestId ? ` (contest ${contestId})` : ""}: ${message}`,
  );

  try {
    // Fold into the not-yet-digested row for this issue, if there is one.
    const folded = await prisma.contestIssue.updateMany({
      where: { fingerprint, digestedAt: null },
      data: {
        occurrences: { increment: 1 },
        lastSeenAt: now,
        message,
        severity,
        resolvedAt: handled ? now : null,
        ...(detailsJson ? { details: detailsJson } : {}),
      },
    });
    if (folded.count === 0) {
      await prisma.contestIssue.create({
        data: {
          contestId,
          severity,
          kind,
          fingerprint,
          message,
          details: detailsJson,
          firstSeenAt: now,
          lastSeenAt: now,
          resolvedAt: handled ? now : undefined,
        },
      });
    }
  } catch (err) {
    logger.error(
      `[contestIssueService] Failed to record ${kind}: ${(err as Error).message}`,
    );
    return;
  }

  // A critical issue nobody has handled doesn't wait for the digest. This is
  // fire-and-forget: it never throws and must not slow the reporting code.
  if (severity === "CRITICAL" && !handled)
    void alertCriticalContestIssue(fingerprint);
}

/** Marks every open row for this issue resolved — called when the system heals it. */
export async function resolveContestIssue(
  kind: ContestIssueKind,
  contestId?: number,
  scope?: string,
): Promise<void> {
  try {
    await prisma.contestIssue.updateMany({
      where: { fingerprint: fingerprintFor(kind, contestId, scope), resolvedAt: null },
      data: { resolvedAt: new Date() },
    });
  } catch (err) {
    logger.error(`[contestIssueService] Failed to resolve ${kind}: ${(err as Error).message}`);
  }
}
