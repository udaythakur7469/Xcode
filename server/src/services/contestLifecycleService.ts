import { Prisma } from "@prisma/client";
import prisma from "../configs/db.js";
import logger from "../configs/loggerConfig.js";
import { invalidateLeaderboardCache } from "./contestLeaderboardService.js";
import { emitContestEnded } from "./contestRealtimeService.js";
import { buildStandingSnapshot, toSnapshotJson } from "./contestStandingsService.js";

// ─── contestLifecycleService ─────────────────────────────────────────────
//
// The contest state machine: SCHEDULED → LIVE → ENDED, plus the midpoint
// and freeze snapshots. Every transition is a compare-and-set — an UPDATE
// that only matches the state it expects — so the delayed job, a retry, and
// the reconciler can all call the same function in any order, any number of
// times, and exactly one of them wins. A late "start" can never resurrect
// an ENDED contest, and "end" can never run twice.
//
// Problem visibility is part of the transition itself: problems leave the
// public bank in the same transaction that flips the contest LIVE, and come
// back in the same transaction that flips it ENDED. Settlement (ratings,
// achievements) is a separate, later step — see contestSettlementService.ts.

const problemIdsOf = async (tx: Prisma.TransactionClient, contestId: number): Promise<number[]> => {
  const rows = await tx.contestProblem.findMany({ where: { contestId }, select: { problemId: true } });
  return rows.map((r) => r.problemId);
};

/** SCHEDULED → LIVE, hiding the contest's problems. Returns false if it wasn't SCHEDULED or its window already passed. */
export async function startContest(contestId: number): Promise<boolean> {
  const started = await prisma.$transaction(async (tx) => {
    // A contest whose whole window has already passed is never started —
    // it goes straight to endContest() instead (see the reconciler).
    const now = new Date();
    const claim = await tx.contest.updateMany({
      where: { id: contestId, status: "SCHEDULED", endTime: { gt: now } },
      data: { status: "LIVE", startedAt: now },
    });
    if (claim.count === 0) return false;

    const contest = await tx.contest.findUniqueOrThrow({ where: { id: contestId }, select: { endTime: true } });
    await tx.problem.updateMany({
      where: { id: { in: await problemIdsOf(tx, contestId) } },
      data: { visibility: "CONTEST_ONLY", hiddenUntil: contest.endTime },
    });
    return true;
  });

  if (started) {
    await invalidateLeaderboardCache(contestId);
    logger.info(`[contestLifecycleService] Contest ${contestId} is now LIVE.`);
  }
  return started;
}

/** Records the standings at the halfway point — feeds only the Comeback achievement. */
export async function captureMidpoint(contestId: number): Promise<boolean> {
  const contest = await prisma.contest.findUnique({
    where: { id: contestId },
    select: { status: true, midpointStandings: true },
  });
  if (!contest || contest.status !== "LIVE" || contest.midpointStandings !== null) return false;

  const rows = await buildStandingSnapshot(contestId, { forDisplay: false });
  const written = await prisma.contest.updateMany({
    where: { id: contestId, status: "LIVE", midpointStandings: { equals: Prisma.DbNull } },
    data: { midpointStandings: toSnapshotJson(rows) },
  });
  return written.count > 0;
}

/**
 * Freezes the public board: captures a display-ready snapshot, which the
 * leaderboard endpoint serves in place of live data until the contest ends.
 */
export async function freezeContest(contestId: number): Promise<boolean> {
  const contest = await prisma.contest.findUnique({
    where: { id: contestId },
    select: { status: true, frozenStandings: true },
  });
  if (!contest || contest.status !== "LIVE" || contest.frozenStandings !== null) return false;

  const rows = await buildStandingSnapshot(contestId, { forDisplay: true });
  const written = await prisma.contest.updateMany({
    where: { id: contestId, status: "LIVE", frozenStandings: { equals: Prisma.DbNull } },
    data: { frozenStandings: toSnapshotJson(rows) },
  });

  if (written.count > 0) {
    await invalidateLeaderboardCache(contestId);
    logger.info(`[contestLifecycleService] Contest ${contestId} standings frozen.`);
  }
  return written.count > 0;
}

/**
 * → ENDED: unfreezes the board, returns the problems to the public bank and
 * announces the end. Accepts SCHEDULED as well as LIVE so a contest that
 * never got to start (an outage covering its whole window) still closes
 * cleanly instead of lingering. Returns false if it had already ended.
 */
export async function endContest(contestId: number): Promise<boolean> {
  const ended = await prisma.$transaction(async (tx) => {
    const claim = await tx.contest.updateMany({
      where: { id: contestId, status: { in: ["SCHEDULED", "LIVE"] } },
      data: { status: "ENDED", frozenStandings: Prisma.DbNull },
    });
    if (claim.count === 0) return false;

    await tx.problem.updateMany({
      where: { id: { in: await problemIdsOf(tx, contestId) } },
      data: { visibility: "PUBLIC", hiddenUntil: null },
    });
    return true;
  });

  if (ended) {
    await invalidateLeaderboardCache(contestId);
    emitContestEnded(contestId);
    logger.info(`[contestLifecycleService] Contest ${contestId} has ENDED.`);
  }
  return ended;
}
