import prisma from "../configs/db.js";
import { TOP_BROADCAST_SIZE } from "../configs/contestConfig.js";
import { emitTopStandings, emitUserRank, LiveRankRow } from "./contestRealtimeService.js";
import { invalidateLeaderboardCache } from "./contestLeaderboardService.js";

// ─── contestRankService ──────────────────────────────────────────────────
//
// Keeps the ContestParticipant.rank column current and tells the right
// people when it moved. One refresh does everything in a fixed number of
// queries regardless of field size:
//
//   1. read the board as it is now,
//   2. rewrite every changed rank in ONE statement using RANK(), so tied
//      participants share a rank ("1224"),
//   3. diff against step 1 and emit only what changed — a private message
//      to each participant whose own row moved, plus a small top-of-board
//      broadcast if (and only if) the top changed.
//
// Refreshes are coalesced upstream (contestRankQueue.ts), so a burst of
// accepted submissions costs one refresh, not one each.

interface BoardRow extends LiveRankRow {
  // The rank column as it was when the board was read (null = never ranked).
  storedRank: number | null;
}

async function readBoard(contestId: number): Promise<BoardRow[]> {
  const rows = await prisma.contestParticipant.findMany({
    where: { contestId },
    orderBy: [{ totalPoints: "desc" }, { penaltyMins: "asc" }, { userId: "asc" }],
    select: { userId: true, rank: true, solvedCount: true, penaltyMins: true, totalPoints: true },
  });
  return rows.map((r) => ({ ...r, rank: r.rank ?? 0, storedRank: r.rank }));
}

/** Rewrites every rank that is out of date, using competition ranking. Returns how many rows changed. */
export async function applySharedRanks(contestId: number): Promise<number> {
  return prisma.$executeRaw`
    UPDATE "ContestParticipant" AS cp
    SET "rank" = ranked.new_rank
    FROM (
      SELECT id, RANK() OVER (ORDER BY "totalPoints" DESC, "penaltyMins" ASC)::int AS new_rank
      FROM "ContestParticipant"
      WHERE "contestId" = ${contestId}
    ) AS ranked
    WHERE cp.id = ranked.id
      AND cp."contestId" = ${contestId}
      AND cp."rank" IS DISTINCT FROM ranked.new_rank
  `;
}

const toLiveRow = ({ userId, rank, solvedCount, penaltyMins, totalPoints }: LiveRankRow): LiveRankRow => ({
  userId,
  rank,
  solvedCount,
  penaltyMins,
  totalPoints,
});

const sameRow = (a: LiveRankRow, b: LiveRankRow): boolean =>
  a.rank === b.rank &&
  a.solvedCount === b.solvedCount &&
  a.penaltyMins === b.penaltyMins &&
  a.totalPoints === b.totalPoints;

/**
 * Refreshes ranks for a contest. `publish` controls the socket emits —
 * settlement refreshes silently, and the live path never publishes while
 * the board is frozen (that would leak exactly what the freeze hides; the
 * true standings still keep computing underneath).
 */
export async function refreshContestRanks(
  contestId: number,
  options: { publish: boolean } = { publish: true },
): Promise<void> {
  const contest = await prisma.contest.findUnique({
    where: { id: contestId },
    select: { status: true, frozenStandings: true },
  });
  if (!contest) return;

  const before = await readBoard(contestId);
  const changedCount = await applySharedRanks(contestId);
  if (changedCount > 0) await invalidateLeaderboardCache(contestId);

  const isFrozen = contest.status === "LIVE" && contest.frozenStandings !== null;
  if (!options.publish || isFrozen) return;

  // Nothing moved and nobody was previously unranked → nothing to say.
  const hadUnrankedRows = before.some((r) => r.storedRank === null);
  if (changedCount === 0 && !hadUnrankedRows) return;

  const after = await readBoard(contestId);
  const beforeByUser = new Map(before.map((r) => [r.userId, r]));

  for (const row of after) {
    const previous = beforeByUser.get(row.userId);
    if (!previous || !sameRow(previous, row)) emitUserRank(contestId, row);
  }

  const topBefore = before.slice(0, TOP_BROADCAST_SIZE).map(toLiveRow);
  const topAfter = after.slice(0, TOP_BROADCAST_SIZE).map(toLiveRow);

  if (JSON.stringify(topBefore) !== JSON.stringify(topAfter)) {
    emitTopStandings(contestId, topAfter);
  }
}
