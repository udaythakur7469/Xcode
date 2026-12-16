import prisma from "../configs/db.js";
import logger from "../configs/loggerConfig.js";
import { getContestAlertEmail } from "../configs/contestConfig.js";
import { sendEmail } from "./emailService.js";
import type { ContestIssueKind } from "./contestIssueService.js";
import { contestAlertEmail } from "../emails/contestAlertEmail.js";
import { DigestIssue } from "../emails/contestDigestEmail.js";
import { FALLBACK_COPY, ISSUE_COPY } from "../utils/contestIssueCopy.js";

// ─── contestAlertService ─────────────────────────────────────────────────
//
// The one exception to "problems wait for the daily digest": a critical
// issue that still needs a human is emailed to the operator straight away.
// Two rules keep it from becoming noise:
//
//   - Once per issue row. `alertedAt` is claimed with a conditional update
//     before sending, so the reconciler re-reporting a stuck settlement
//     every 30 seconds folds into the same row and never re-sends. The
//     next digest closes the row, so a problem that is still open the next
//     day alerts again.
//   - Only what the system couldn't fix. Issues reported as handled (the
//     reconciler already started the late contest) never alert — they are
//     digest material.
//
// This sends through emailService directly, NOT through the contest-email
// queue: a Redis outage is a likely cause of a critical issue, and an
// alert that depends on Redis would go quiet exactly when it matters.
// It never throws, for the same reason reportContestIssue never does.

export async function alertCriticalContestIssue(fingerprint: string): Promise<void> {
  try {
    // The daily digest already warns about a missing alert address, so this
    // stays quiet rather than logging on every report.
    const recipient = getContestAlertEmail();
    if (!recipient) return;

    const now = new Date();
    const claimed = await prisma.contestIssue.updateMany({
      where: { fingerprint, severity: "CRITICAL", digestedAt: null, resolvedAt: null, alertedAt: null },
      data: { alertedAt: now },
    });
    if (claimed.count === 0) return;

    const row = await prisma.contestIssue.findFirst({
      where: { fingerprint, digestedAt: null, alertedAt: now },
      include: { contest: { select: { title: true } } },
      orderBy: { id: "desc" },
    });
    if (!row) return;

    const copy = ISSUE_COPY[row.kind as ContestIssueKind] ?? FALLBACK_COPY;
    const issue: DigestIssue = {
      severity: "CRITICAL",
      title: copy.title,
      message: row.message,
      contestTitle: row.contest?.title ?? null,
      occurrences: row.occurrences,
      firstSeenAt: row.firstSeenAt,
      lastSeenAt: row.lastSeenAt,
      isOpen: true,
      nextStep: copy.nextStep,
    };

    const subject = `[Xcode Contests] CRITICAL — ${copy.title}${issue.contestTitle ? ` (${issue.contestTitle})` : ""}`;

    try {
      await sendEmail(recipient, subject, contestAlertEmail({ issue, kind: row.kind, contestId: row.contestId, detectedAt: now }));
    } catch (err) {
      // Release the claim so the next report of this issue tries again.
      await prisma.contestIssue.updateMany({ where: { id: row.id, alertedAt: now }, data: { alertedAt: null } });
      throw err;
    }

    logger.info(`[contestAlertService] Critical alert sent for ${row.kind}${row.contestId ? ` (contest ${row.contestId})` : ""}.`);
  } catch (err) {
    logger.error(`[contestAlertService] Failed to send the critical alert for ${fingerprint}: ${(err as Error).message}`);
  }
}
