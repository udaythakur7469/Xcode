import { Prisma } from "@prisma/client";
import prisma from "../configs/db.js";
import { assignSharedRanks, deriveStanding } from "../utils/contestScoring.js";

// ─── contestStandingsService ─────────────────────────────────────────────
//
// The database half of scoring. Two jobs:
//
//   1. recomputeParticipantStanding — rewrites one participant's cached
//      points/solved/penalty from their ContestSubmission rows, serialised
//      per participant with a row lock, so concurrent or retried stats jobs
//      for the same user can never double-score or lose a penalty.
//   2. buildStandingSnapshot — a point-in-time, fully ranked copy of the
//      board, used for the midpoint and freeze snapshots.
//
// The arithmetic itself lives in utils/contestScoring.ts (pure, tested).

/**
 * Rebuilds this participant's standing from scratch. Returns true when any
 * of the cached columns actually changed, so callers only schedule a rank
 * refresh when the board can have moved.
 */
export async function recomputeParticipantStanding(contestId: number, userId: number): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    // Serialise per participant: whoever holds this lock folds the rows,
    // everyone else waits and then folds the (now complete) set again.
    const locked = await tx.$queryRaw<{ id: number }[]>`
      SELECT id FROM "ContestParticipant"
      WHERE "contestId" = ${contestId} AND "userId" = ${userId}
      FOR UPDATE
    `;
    if (locked.length === 0) return false;

    const [contest, problems, submissions, participant] = await Promise.all([
      tx.contest.findUnique({ where: { id: contestId }, select: { startTime: true } }),
      tx.contestProblem.findMany({ where: { contestId }, select: { id: true, label: true, points: true } }),
      tx.contestSubmission.findMany({
        where: { contestId, userId },
        select: { id: true, contestProblemId: true, isAccepted: true, submittedAt: true },
      }),
      tx.contestParticipant.findUnique({
        where: { contestId_userId: { contestId, userId } },
        select: { solvedCount: true, totalPoints: true, penaltyMins: true },
      }),
    ]);
    if (!contest || !participant) return false;

    const standing = deriveStanding(contest.startTime, problems, submissions);

    const unchanged =
      participant.solvedCount === standing.solvedCount &&
      participant.totalPoints === standing.totalPoints &&
      participant.penaltyMins === standing.penaltyMins;
    if (unchanged) return false;

    await tx.contestParticipant.update({
      where: { contestId_userId: { contestId, userId } },
      data: {
        solvedCount: standing.solvedCount,
        totalPoints: standing.totalPoints,
        penaltyMins: standing.penaltyMins,
      },
    });
    return true;
  });
}

// ── Snapshots ─────────────────────────────────────────────────────────────

export interface StandingSnapshotRow {
  userId: number;
  rank: number;
  solvedCount: number;
  penaltyMins: number;
  totalPoints: number;
  // Present on the freeze snapshot: everything the leaderboard needs to
  // render a page without touching the live tables again.
  solvedProblems?: { label: string; submittedAtMins: number }[];
  name?: string;
  rating?: number;
}

/**
 * A fully ranked copy of the board right now. `forDisplay` additionally
 * attaches each participant's solved problems, name and rating — only the
 * freeze snapshot needs that, since it has to be captured at a point in
 * time (reading live after the freeze would leak later solves).
 */
export async function buildStandingSnapshot(
  contestId: number,
  options: { forDisplay: boolean },
): Promise<StandingSnapshotRow[]> {
  const participants = await prisma.contestParticipant.findMany({
    where: { contestId },
    select: { userId: true, solvedCount: true, penaltyMins: true, totalPoints: true },
  });

  const ranked = assignSharedRanks(participants);

  if (!options.forDisplay) return ranked;

  const [solvedByUser, users] = await Promise.all([
    getSolvedProblemsByUser(contestId),
    prisma.user.findMany({
      where: { id: { in: participants.map((p) => p.userId) } },
      select: { id: true, name: true, contestRating: true },
    }),
  ]);
  const userById = new Map(users.map((u) => [u.id, u]));

  return ranked.map((row) => {
    const user = userById.get(row.userId);
    return {
      ...row,
      solvedProblems: solvedByUser.get(row.userId) ?? [],
      name: user?.name ?? "Unknown",
      rating: user?.contestRating ?? 1200,
    };
  });
}

/**
 * Each user's solved problems for a contest — one entry per problem, from
 * their EARLIEST accepted submission (not only the contest-wide first
 * solver's, which is what the leaderboard used to show).
 */
export async function getSolvedProblemsByUser(
  contestId: number,
  userIds?: number[],
): Promise<Map<number, { label: string; submittedAtMins: number }[]>> {
  const accepted = await prisma.contestSubmission.findMany({
    where: { contestId, isAccepted: true, ...(userIds ? { userId: { in: userIds } } : {}) },
    orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
    select: { userId: true, contestProblemId: true, submittedAtMins: true, contestProblem: { select: { label: true } } },
  });

  const seen = new Set<string>();
  const byUser = new Map<number, { label: string; submittedAtMins: number }[]>();

  for (const a of accepted) {
    const key = `${a.userId}:${a.contestProblemId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const list = byUser.get(a.userId) ?? [];
    list.push({ label: a.contestProblem.label, submittedAtMins: a.submittedAtMins });
    byUser.set(a.userId, list);
  }

  return byUser;
}

export const toSnapshotJson = (rows: StandingSnapshotRow[]): Prisma.InputJsonValue =>
  rows as unknown as Prisma.InputJsonValue;
