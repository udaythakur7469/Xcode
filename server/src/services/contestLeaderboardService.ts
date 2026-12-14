import { CacheService } from "@periodic/osmium";
import prisma from "../configs/db.js";
import redis from "../configs/redisConfig.js";
import logger from "../configs/loggerConfig.js";
import {
  LEADERBOARD_TTL_ENDED_SECONDS,
  LEADERBOARD_TTL_FROZEN_SECONDS,
  LEADERBOARD_TTL_LIVE_SECONDS,
} from "../configs/contestConfig.js";
import { getTitleForRating } from "../utils/titles.js";
import { getSolvedProblemsByUser, StandingSnapshotRow } from "./contestStandingsService.js";

// ─── contestLeaderboardService ───────────────────────────────────────────
//
// Builds one page of a contest's public leaderboard and caches it briefly.
// The leaderboard is public and identical for every viewer, so one cached
// page serves everyone: a few seconds while the contest is live (kept fresh
// by invalidating whenever ranks are refreshed), the whole freeze while the
// board is frozen (the snapshot can't change), and longer once it has
// ended. A viewer's OWN rank never goes through this cache — it arrives
// over their private socket room.

const cache = new CacheService(redis);

const PAGE_SIZE = 50;

type BoardState = "live" | "frozen" | "ended";

export interface LeaderboardContest {
  id: number;
  status: "SCHEDULED" | "LIVE" | "ENDED";
  frozenStandings: unknown;
  settledAt: Date | null;
  problems: { label: string }[];
}

export interface LeaderboardRowView {
  userId: number;
  name: string;
  rating: number;
  title: string;
  rank: number | null;
  solvedCount: number;
  penaltyMins: number;
  totalPoints: number;
  ratingDelta: number | null;
  solvedProblems: { label: string; submittedAtMins: number }[];
}

export interface LeaderboardPage {
  leaderboard: LeaderboardRowView[];
  total: number;
  page: number;
  pageSize: number;
  isFrozen: boolean;
  isSettled: boolean;
  problemLabels: string[];
}

// ── Cache plumbing ────────────────────────────────────────────────────────

const leaderboardTag = (contestId: number): string => `contest:${contestId}:leaderboard`;

const leaderboardKey = (contestId: number, search: string, page: number): string =>
  `contest:${contestId}:leaderboard:${encodeURIComponent(search.toLowerCase())}:${page}`;

const ttlFor = (state: BoardState): number =>
  state === "live"
    ? LEADERBOARD_TTL_LIVE_SECONDS
    : state === "frozen"
      ? LEADERBOARD_TTL_FROZEN_SECONDS
      : LEADERBOARD_TTL_ENDED_SECONDS;

/** Drops every cached page for a contest — called whenever ranks or the contest's state change. */
export async function invalidateLeaderboardCache(contestId: number): Promise<void> {
  await cache
    .invalidateByTags([leaderboardTag(contestId)])
    .catch((err) => logger.error(`[contestLeaderboardService] Failed to invalidate cache for contest ${contestId}: ${err}`));
}

// ── Page builders ─────────────────────────────────────────────────────────

const toRowView = (
  row: StandingSnapshotRow,
  user: { name: string | null; rating: number },
  ratingDelta: number | null,
  solvedProblems: { label: string; submittedAtMins: number }[],
): LeaderboardRowView => ({
  userId: row.userId,
  name: user.name ?? "Unknown",
  rating: user.rating,
  title: getTitleForRating(user.rating).name,
  rank: row.rank,
  solvedCount: row.solvedCount,
  penaltyMins: row.penaltyMins,
  totalPoints: row.totalPoints,
  ratingDelta,
  solvedProblems,
});

/** Frozen board: served entirely from the snapshot taken at freeze time. */
async function buildFrozenPage(contest: LeaderboardContest, search: string, page: number): Promise<LeaderboardPage> {
  const snapshot = [...(contest.frozenStandings as StandingSnapshotRow[])].sort((a, b) => a.rank - b.rank);

  // Snapshots store each row's name and rating. Ones frozen before that
  // was stored are filled in from the user table — for the requested page
  // only, or for everyone when a search needs every name.
  const fillMissingUsers = async (rows: StandingSnapshotRow[]): Promise<StandingSnapshotRow[]> => {
    const missing = rows.filter((r) => r.name === undefined).map((r) => r.userId);
    if (missing.length === 0) return rows;
    const users = await prisma.user.findMany({
      where: { id: { in: missing } },
      select: { id: true, name: true, contestRating: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));
    return rows.map((r) =>
      r.name !== undefined ? r : { ...r, name: byId.get(r.userId)?.name ?? "Unknown", rating: byId.get(r.userId)?.contestRating ?? 1200 },
    );
  };

  let candidates = snapshot;
  if (search) {
    const needle = search.toLowerCase();
    candidates = (await fillMissingUsers(snapshot)).filter((r) => (r.name ?? "").toLowerCase().includes(needle));
  }

  const pageRows = await fillMissingUsers(candidates.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE));

  return {
    leaderboard: pageRows.map((row) =>
      toRowView(row, { name: row.name ?? "Unknown", rating: row.rating ?? 1200 }, null, row.solvedProblems ?? []),
    ),
    total: candidates.length,
    page,
    pageSize: PAGE_SIZE,
    isFrozen: true,
    isSettled: false,
    problemLabels: contest.problems.map((p) => p.label),
  };
}

/** Live or ended board: read from the participant table, solved cells derived per user. */
async function buildLivePage(contest: LeaderboardContest, search: string, page: number): Promise<LeaderboardPage> {
  const where = {
    contestId: contest.id,
    ...(search ? { user: { name: { contains: search, mode: "insensitive" as const } } } : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.contestParticipant.findMany({
      where,
      // userId is a final tiebreak so equal standings page deterministically.
      orderBy: [{ totalPoints: "desc" }, { penaltyMins: "asc" }, { userId: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { user: { select: { id: true, name: true, contestRating: true } } },
    }),
    prisma.contestParticipant.count({ where }),
  ]);

  // One query for every solved problem across this page, not N+1.
  const solvedByUser = await getSolvedProblemsByUser(
    contest.id,
    rows.map((r) => r.userId),
  );

  return {
    leaderboard: rows.map((row) =>
      toRowView(
        { ...row, rank: row.rank as number },
        { name: row.user.name, rating: row.user.contestRating },
        row.ratingDelta,
        solvedByUser.get(row.userId) ?? [],
      ),
    ),
    total,
    page,
    pageSize: PAGE_SIZE,
    isFrozen: false,
    isSettled: contest.settledAt !== null,
    problemLabels: contest.problems.map((p) => p.label),
  };
}

export async function getLeaderboardPage(
  contest: LeaderboardContest,
  rawSearch: string,
  page: number,
): Promise<LeaderboardPage> {
  const search = rawSearch.trim().slice(0, 50);
  const isFrozen = contest.status === "LIVE" && contest.frozenStandings !== null;
  const state: BoardState = isFrozen ? "frozen" : contest.status === "ENDED" ? "ended" : "live";

  return cache.getOrSet(
    leaderboardKey(contest.id, search, page),
    () => (isFrozen ? buildFrozenPage(contest, search, page) : buildLivePage(contest, search, page)),
    ttlFor(state),
    [leaderboardTag(contest.id)],
  );
}
