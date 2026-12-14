import { Prisma } from "@prisma/client";
import prisma from "../configs/db.js";
import logger from "../configs/loggerConfig.js";
import {
  SETTLEMENT_DRAIN_CAP_MS,
  SETTLEMENT_DRAIN_POLL_MS,
} from "../configs/contestConfig.js";
import { countPendingContestStats } from "../queues/statsQueue.js";
import { enqueueResultEmails } from "../queues/contestEmailQueue.js";
import { isRatingWindowSufficient, liveFraction } from "../utils/contestRules.js";
import { pickFirstAccepts } from "../utils/contestScoring.js";
import { computeRatingDeltas, RatingParticipant, RatingResult } from "./ratingService.js";
import { refreshContestRanks } from "./contestRankService.js";
import { invalidateLeaderboardCache } from "./contestLeaderboardService.js";
import { emitContestSettled } from "./contestRealtimeService.js";
import { reportContestIssue, resolveContestIssue } from "./contestIssueService.js";
import { StandingSnapshotRow } from "./contestStandingsService.js";
import {
  checkComeback,
  checkCrossContestAchievements,
  checkPerContestAchievements,
  checkUpsetWinner,
  unlockFirstToSolve,
} from "./achievementService.js";

// ─── contestSettlementService ────────────────────────────────────────────
//
// Everything that happens after a contest has ended and its results are
// final: ratings, "first to solve", achievements, the result emails. It runs
// as its own job, a minute after the end (see contestLifecycleQueue.ts), so
// the end itself — flipping to ENDED, un-hiding problems — is instant and
// can never be held up by this heavier work.
//
// The shape is deliberate:
//
//   1. DRAIN   — wait (bounded) for contest submissions still in the stats
//                queue, so a submission received before the end is counted.
//   2. PLAN    — compute every result in memory: final shared ranks, who is
//                rated, rating deltas, who solved each problem first.
//   3. APPLY   — write ALL of it in ONE database transaction, ending with
//                the `settledAt` stamp. Either everything lands or nothing
//                does, so a crash can never leave half the field rated.
//   4. AFTER   — achievements, the settled broadcast and the result emails.
//                Best-effort and individually idempotent: a failure here can
//                never undo the (already committed) settlement.
//
// Re-running a settled contest is a no-op, so retries and the reconciler
// can call this freely.

const SETTLEMENT_LOCK_NAMESPACE = 7301;
const SQL_BATCH_SIZE = 500;
const ACHIEVEMENT_BATCH_SIZE = 5;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const chunk = <T>(items: T[], size: number): T[][] => {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
};

// ── 1. Drain ──────────────────────────────────────────────────────────────

export interface DrainResult {
  drained: boolean;
  pending: number;
}

export async function waitForContestDrain(contestId: number): Promise<DrainResult> {
  const deadline = Date.now() + SETTLEMENT_DRAIN_CAP_MS;

  for (;;) {
    const pending = await countPendingContestStats(contestId);
    if (pending === 0) return { drained: true, pending: 0 };
    if (Date.now() >= deadline) return { drained: false, pending };
    await sleep(SETTLEMENT_DRAIN_POLL_MS);
  }
}

// ── 2. Plan ───────────────────────────────────────────────────────────────

interface ActiveParticipant {
  userId: number;
  rank: number;
  solvedCount: number;
  penaltyMins: number;
  totalPoints: number;
  rating: number;
}

interface SettlementPlan {
  active: ActiveParticipant[];
  wrongByUser: Map<number, number>;
  firstAcceptIds: number[];
  firstSolverUserIds: number[];
  ratingInputs: RatingParticipant[];
  deltas: RatingResult[];
}

async function buildSettlementPlan(contest: {
  id: number;
  rated: boolean;
  ratingWeight: number;
  startTime: Date;
  endTime: Date;
  startedAt: Date | null;
}): Promise<SettlementPlan> {
  const contestId = contest.id;

  const [participants, activeRows, wrongRows, acceptedRows] = await Promise.all([
    prisma.contestParticipant.findMany({
      where: { contestId },
      select: {
        userId: true,
        rank: true,
        solvedCount: true,
        penaltyMins: true,
        totalPoints: true,
        user: { select: { contestRating: true } },
      },
    }),
    prisma.contestSubmission.groupBy({ by: ["userId"], where: { contestId } }),
    prisma.contestSubmission.groupBy({
      by: ["userId"],
      where: { contestId, isAccepted: false },
      _count: { _all: true },
    }),
    prisma.contestSubmission.findMany({
      where: { contestId, isAccepted: true },
      select: { id: true, userId: true, contestProblemId: true, submittedAt: true },
    }),
  ]);

  // Only people who actually submitted are part of the results. A
  // registered no-show stays on the leaderboard but isn't rated, doesn't
  // count towards the field, and earns no achievements.
  const activeIds = new Set(activeRows.map((r) => r.userId));
  const active: ActiveParticipant[] = participants
    .filter((p) => activeIds.has(p.userId))
    .map((p) => ({
      userId: p.userId,
      rank: p.rank ?? participants.length,
      solvedCount: p.solvedCount,
      penaltyMins: p.penaltyMins,
      totalPoints: p.totalPoints,
      rating: p.user.contestRating,
    }));

  const wrongByUser = new Map(wrongRows.map((r) => [r.userId, r._count._all]));

  const firstAccepts = [...pickFirstAccepts(acceptedRows).values()];
  const firstAcceptIds = firstAccepts.map((s) => s.id);
  const firstSolverUserIds = firstAccepts.map((s) => s.userId);

  // ── Ratings ─────────────────────────────────────────────────────────
  let ratingInputs: RatingParticipant[] = [];
  let deltas: RatingResult[] = [];

  const ratable = contest.rated && active.length >= 2;
  if (ratable && !isRatingWindowSufficient(contest)) {
    await reportContestIssue({
      kind: "UNRATED_SHORT_WINDOW",
      severity: "WARNING",
      contestId,
      message: `Contest ran for only ${Math.round(liveFraction(contest) * 100)}% of its intended window, so it was left unrated.`,
      details: { liveFraction: liveFraction(contest), participants: active.length },
      handled: true,
    });
  } else if (ratable) {
    const history = await prisma.ratingHistory.groupBy({
      by: ["userId"],
      where: { userId: { in: active.map((a) => a.userId) } },
      _count: { _all: true },
    });
    const playedByUser = new Map(history.map((h) => [h.userId, h._count._all]));

    ratingInputs = active.map((a) => ({
      userId: a.userId,
      rating: a.rating,
      rank: a.rank,
      contestsPlayed: playedByUser.get(a.userId) ?? 0,
    }));
    deltas = computeRatingDeltas(ratingInputs, contest.ratingWeight);
  }

  return { active, wrongByUser, firstAcceptIds, firstSolverUserIds, ratingInputs, deltas };
}

// ── 3. Apply ──────────────────────────────────────────────────────────────

async function applySettlement(contestId: number, plan: SettlementPlan): Promise<boolean> {
  return prisma.$transaction(
    async (tx) => {
      // Two settlements of the same contest can never interleave.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SETTLEMENT_LOCK_NAMESPACE}::int, ${contestId}::int)`;

      const fresh = await tx.contest.findUniqueOrThrow({ where: { id: contestId }, select: { settledAt: true } });
      if (fresh.settledAt) return false;

      for (const batch of chunk(plan.deltas, SQL_BATCH_SIZE)) {
        const values = Prisma.join(
          batch.map((d) => Prisma.sql`(${d.userId}::int, ${d.ratingBefore}::int, ${d.ratingAfter}::int, ${d.delta}::int)`),
        );

        await tx.$executeRaw`
          UPDATE "ContestParticipant" AS cp
          SET "ratingBefore" = v.rating_before, "ratingAfter" = v.rating_after, "ratingDelta" = v.delta
          FROM (VALUES ${values}) AS v(user_id, rating_before, rating_after, delta)
          WHERE cp."contestId" = ${contestId} AND cp."userId" = v.user_id
        `;
        await tx.$executeRaw`
          UPDATE "User" AS u
          SET "contestRating" = v.rating_after, "peakRating" = GREATEST(u."peakRating", v.rating_after)
          FROM (VALUES ${values}) AS v(user_id, rating_before, rating_after, delta)
          WHERE u.id = v.user_id
        `;
      }

      if (plan.deltas.length > 0) {
        await tx.ratingHistory.createMany({
          data: plan.deltas.map((d) => ({ userId: d.userId, contestId, rating: d.ratingAfter, delta: d.delta })),
        });
      }

      // First to solve — rewritten from scratch so a settled contest has
      // exactly one flagged row per solved problem.
      await tx.contestSubmission.updateMany({ where: { contestId, isFirstAccept: true }, data: { isFirstAccept: false } });
      if (plan.firstAcceptIds.length > 0) {
        await tx.contestSubmission.updateMany({
          where: { id: { in: plan.firstAcceptIds } },
          data: { isFirstAccept: true },
        });
      }

      await tx.contest.update({ where: { id: contestId }, data: { settledAt: new Date() } });
      return true;
    },
    { maxWait: 10_000, timeout: 120_000 },
  );
}

// ── 4. After ──────────────────────────────────────────────────────────────

async function runInBatches<T>(items: T[], size: number, task: (item: T) => Promise<void>): Promise<void> {
  for (const batch of chunk(items, size)) {
    await Promise.all(
      batch.map((item) =>
        task(item).catch((err) => logger.error(`[contestSettlementService] Post-settlement task failed: ${(err as Error).message}`)),
      ),
    );
  }
}

async function runPostSettlement(
  contest: { id: number; midpointStandings: unknown; problemCount: number },
  plan: SettlementPlan,
): Promise<void> {
  const contestId = contest.id;

  await unlockFirstToSolve(plan.firstSolverUserIds, contestId);

  const midpoint = (contest.midpointStandings as StandingSnapshotRow[] | null) ?? [];
  const midpointRankByUser = new Map(midpoint.map((row) => [row.userId, row.rank]));

  await runInBatches(plan.active, ACHIEVEMENT_BATCH_SIZE, async (p) => {
    await checkPerContestAchievements({
      userId: p.userId,
      contestId,
      rank: p.rank,
      solvedCount: p.solvedCount,
      totalProblems: contest.problemCount,
      wrongSubmissionCount: plan.wrongByUser.get(p.userId) ?? 0,
    });
    await checkComeback(contestId, p.userId, midpointRankByUser.get(p.userId), p.rank, plan.active.length);
    await checkCrossContestAchievements(p.userId);
  });

  // Upset Winner needs the field's average pre-contest rating — computed
  // once, after every rating is known, not per participant.
  if (plan.ratingInputs.length > 0) {
    const fieldAverage = plan.ratingInputs.reduce((sum, r) => sum + r.rating, 0) / plan.ratingInputs.length;
    for (const winner of plan.active.filter((p) => p.rank === 1)) {
      await checkUpsetWinner(contestId, winner.userId, winner.rating, fieldAverage);
    }
  }
}

// ── Entry point ───────────────────────────────────────────────────────────

export interface SettlementResult {
  status: "settled" | "skipped";
  reason?: string;
  participants: number;
  rated: boolean;
}

const skipped = (reason: string): SettlementResult => ({ status: "skipped", reason, participants: 0, rated: false });

export async function settleContest(contestId: number): Promise<SettlementResult> {
  const contest = await prisma.contest.findUnique({
    where: { id: contestId },
    include: { _count: { select: { problems: true } } },
  });

  if (!contest) return skipped("contest not found");
  if (contest.status !== "ENDED") return skipped("contest has not ended");
  if (contest.settledAt) return skipped("already settled");

  // Contests settled by the previous settlement code have rating rows but
  // no settledAt stamp. Never rate one of those a second time.
  const alreadyRated = await prisma.ratingHistory.count({ where: { contestId } });
  if (alreadyRated > 0) {
    await prisma.contest.updateMany({ where: { id: contestId, settledAt: null }, data: { settledAt: new Date() } });
    return skipped("ratings were already written by an earlier settlement");
  }

  const drain = await waitForContestDrain(contestId);
  if (!drain.drained) {
    await reportContestIssue({
      kind: "DRAIN_TIMEOUT",
      severity: "WARNING",
      contestId,
      message: `Settled with ${drain.pending} submission(s) still unprocessed after waiting ${Math.round(SETTLEMENT_DRAIN_CAP_MS / 1000)}s.`,
      details: { pending: drain.pending },
      handled: true,
    });
  }

  // Final ranks, computed silently — the live-update path is over.
  await refreshContestRanks(contestId, { publish: false });

  const plan = await buildSettlementPlan(contest);
  const applied = await applySettlement(contestId, plan);
  if (!applied) return skipped("settled concurrently");
  await invalidateLeaderboardCache(contestId);

  await runPostSettlement(
    { id: contestId, midpointStandings: contest.midpointStandings, problemCount: contest._count.problems },
    plan,
  );

  emitContestSettled(contestId);
  await enqueueResultEmails(contestId).catch((err) =>
    logger.error(`[contestSettlementService] Failed to queue result emails for contest ${contestId}: ${(err as Error).message}`),
  );

  await Promise.all([resolveContestIssue("SETTLEMENT_FAILED", contestId), resolveContestIssue("SETTLEMENT_STUCK", contestId)]);

  logger.info(
    `[contestSettlementService] Contest ${contestId} settled — ${plan.active.length} participant(s), ${plan.deltas.length} rated.`,
  );
  return { status: "settled", participants: plan.active.length, rated: plan.deltas.length > 0 };
}
