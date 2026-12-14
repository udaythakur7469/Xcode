import prisma from "../configs/db.js";
import redis from "../configs/redisConfig.js";
import logger from "../configs/loggerConfig.js";
import { DIGEST_MAX_ISSUES, DIGEST_WINDOW_MS, getContestAlertEmail } from "../configs/contestConfig.js";
import { ContestIssueKind } from "./contestIssueService.js";
import { getContestHealthSnapshot } from "./contestHealthService.js";
import { sendEmail } from "./emailService.js";
import { ContestDigestData, contestDigestEmail, DigestIssue } from "../emails/contestDigestEmail.js";
import { formatISTDay } from "../utils/contestTimeFormat.js";

// ─── contestDigestService ────────────────────────────────────────────────
//
// Once a day, at midnight IST, everything the contest system recorded in
// its issue ledger — plus a 24-hour activity snapshot — goes out as ONE
// email, whether it's a problem report or a short "all healthy" note. The
// issues themselves are written elsewhere (contestIssueService.ts); this
// file only reads, groups and sends.

const ISSUE_COPY: Record<ContestIssueKind, { title: string; nextStep: string }> = {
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

const FALLBACK_COPY = { title: "Contest issue", nextStep: "Check the server logs for details." };

/** The IST calendar day used to make sure only one digest goes out per day. */
const dayKey = (now: Date): string => new Date(now.getTime() + 330 * 60 * 1000).toISOString().slice(0, 10);

// ── Build ─────────────────────────────────────────────────────────────────

export async function buildDigest(now: Date): Promise<{ data: ContestDigestData; issueRowIds: number[] }> {
  const windowStart = new Date(now.getTime() - DIGEST_WINDOW_MS);

  const rows = await prisma.contestIssue.findMany({
    where: { OR: [{ resolvedAt: null }, { lastSeenAt: { gte: windowStart } }] },
    include: { contest: { select: { title: true } } },
    orderBy: { lastSeenAt: "desc" },
    take: 500,
  });

  // One entry per distinct issue, however many rows it spans.
  const grouped = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = grouped.get(row.fingerprint) ?? [];
    list.push(row);
    grouped.set(row.fingerprint, list);
  }

  const issues: DigestIssue[] = [...grouped.values()].map((group) => {
    const latest = group[0]; // rows are newest-first
    const copy = ISSUE_COPY[latest.kind as ContestIssueKind] ?? FALLBACK_COPY;
    return {
      severity: group.some((r) => r.severity === "CRITICAL") ? "CRITICAL" : "WARNING",
      title: copy.title,
      message: latest.message,
      contestTitle: latest.contest?.title ?? null,
      occurrences: group.filter((r) => r.lastSeenAt >= windowStart).reduce((sum, r) => sum + r.occurrences, 0) || latest.occurrences,
      firstSeenAt: group.reduce((min, r) => (r.firstSeenAt < min ? r.firstSeenAt : min), latest.firstSeenAt),
      lastSeenAt: latest.lastSeenAt,
      isOpen: group.some((r) => r.resolvedAt === null),
      nextStep: copy.nextStep,
    };
  });

  // Needs-attention first, then critical before warning, then most recent.
  issues.sort((a, b) => {
    if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
    if (a.severity !== b.severity) return a.severity === "CRITICAL" ? -1 : 1;
    return b.lastSeenAt.getTime() - a.lastSeenAt.getTime();
  });

  const shown = issues.slice(0, DIGEST_MAX_ISSUES);

  const [ended, health] = await Promise.all([
    prisma.contest.findMany({
      where: { status: "ENDED", endTime: { gte: windowStart, lte: now } },
      select: { settledAt: true, rated: true, _count: { select: { participants: true } } },
    }),
    getContestHealthSnapshot(now),
  ]);

  const data: ContestDigestData = {
    dayLabel: formatISTDay(now),
    generatedAt: now,
    issues: shown,
    hiddenIssueCount: issues.length - shown.length,
    activity: {
      contestsEnded: ended.length,
      contestsSettled: ended.filter((c) => c.settledAt !== null).length,
      participants: ended.reduce((sum, c) => sum + c._count.participants, 0),
      ratedContests: ended.filter((c) => c.rated).length,
    },
    overdue: health.overdue,
    upcoming: health.upcoming.map((u) => ({ title: u.title, type: u.type, startTime: new Date(u.startTime) })),
  };

  return { data, issueRowIds: rows.map((r) => r.id) };
}

// ── Send ──────────────────────────────────────────────────────────────────

export interface DigestResult {
  sent: boolean;
  reason?: string;
  issueCount?: number;
}

export async function sendContestDigest(now: Date = new Date()): Promise<DigestResult> {
  const recipient = getContestAlertEmail();
  if (!recipient) {
    logger.warn("[contestDigestService] CONTEST_ALERT_EMAIL is not set — skipping the daily digest.");
    return { sent: false, reason: "CONTEST_ALERT_EMAIL is not set" };
  }

  // One digest per IST day, even if the job is retried or the worker restarts.
  const lockKey = `contest:digest:${dayKey(now)}`;
  const acquired = await redis.set(lockKey, "1", "EX", 24 * 60 * 60, "NX");
  if (!acquired) return { sent: false, reason: "already sent today" };

  try {
    const { data, issueRowIds } = await buildDigest(now);
    const critical = data.issues.filter((i) => i.severity === "CRITICAL").length;
    const warnings = data.issues.length - critical;

    const subject =
      data.issues.length === 0
        ? `[Xcode Contests] All healthy — ${data.dayLabel}`
        : `[Xcode Contests] ${critical} critical, ${warnings} warning${warnings === 1 ? "" : "s"} — ${data.dayLabel}`;

    await sendEmail(recipient, subject, contestDigestEmail(data));

    // Marking digested stops these rows absorbing new occurrences, so the
    // next day's report starts a fresh row.
    await prisma.contestIssue.updateMany({
      where: { id: { in: issueRowIds }, digestedAt: null },
      data: { digestedAt: now },
    });

    logger.info(`[contestDigestService] Daily digest sent (${data.issues.length} issue(s)).`);
    return { sent: true, issueCount: data.issues.length };
  } catch (err) {
    // Release the lock so a retry can actually try again.
    await redis.del(lockKey);
    throw err;
  }
}
