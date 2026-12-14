import prisma from "../configs/db.js";
import {
  LIFECYCLE_LATE_THRESHOLD_MS,
  SETTLEMENT_RECONCILE_WINDOW_MS,
  SETTLEMENT_STUCK_AFTER_MS,
} from "../configs/contestConfig.js";

// ─── contestHealthService ────────────────────────────────────────────────
//
// A read-only snapshot of whether the contest system is keeping up with the
// clock: any contest overdue to start or end, any settlement stuck, and how
// many unresolved issues are on the ledger. Served at /api/contest/health
// (for an uptime monitor or a quick manual check) and embedded in the daily
// digest email. It never changes anything and needs no admin — it exposes
// counts and upcoming public contest titles only.

export interface ContestHealthSnapshot {
  status: "ok" | "degraded";
  checkedAt: string;
  overdue: {
    notStarted: number;
    notEnded: number;
    notSettled: number;
  };
  openIssues: {
    critical: number;
    warning: number;
  };
  upcoming: { title: string; type: string; startTime: string }[];
}

export async function getContestHealthSnapshot(now: Date = new Date()): Promise<ContestHealthSnapshot> {
  const lateCutoff = new Date(now.getTime() - LIFECYCLE_LATE_THRESHOLD_MS);
  const stuckCutoff = new Date(now.getTime() - SETTLEMENT_STUCK_AFTER_MS);
  const windowStart = new Date(now.getTime() - SETTLEMENT_RECONCILE_WINDOW_MS);

  const [notStarted, notEnded, notSettled, openByseverity, upcoming] = await Promise.all([
    prisma.contest.count({ where: { status: "SCHEDULED", startTime: { lte: lateCutoff } } }),
    prisma.contest.count({ where: { status: "LIVE", endTime: { lte: lateCutoff } } }),
    prisma.contest.count({
      where: { status: "ENDED", settledAt: null, endTime: { gt: windowStart, lte: stuckCutoff } },
    }),
    prisma.contestIssue.groupBy({ by: ["severity"], where: { resolvedAt: null }, _count: { _all: true } }),
    prisma.contest.findMany({
      where: { status: "SCHEDULED", startTime: { gt: now } },
      orderBy: { startTime: "asc" },
      take: 4,
      select: { title: true, type: true, startTime: true },
    }),
  ]);

  const openCount = (severity: "CRITICAL" | "WARNING"): number =>
    openByseverity.find((row) => row.severity === severity)?._count._all ?? 0;

  const critical = openCount("CRITICAL");
  const overdueTotal = notStarted + notEnded + notSettled;

  return {
    status: overdueTotal > 0 || critical > 0 ? "degraded" : "ok",
    checkedAt: now.toISOString(),
    overdue: { notStarted, notEnded, notSettled },
    openIssues: { critical, warning: openCount("WARNING") },
    upcoming: upcoming.map((c) => ({ title: c.title, type: c.type, startTime: c.startTime.toISOString() })),
  };
}
