import createHttpError from "http-errors";
import prisma from "../configs/db.js";
import { Difficulty, Prisma } from "@prisma/client";
import { PUBLIC_PROBLEM } from "../utils/problemVisibility.js";
import {
  NAVIGATION_DEFAULT_LIMIT,
  NAVIGATION_DIFFICULTIES,
  NAVIGATION_MAX_LIMIT,
  NAVIGATION_STATUSES,
} from "../constants/problemNavigation.js";

export type NavigationStatus = (typeof NAVIGATION_STATUSES)[number];

export interface NavigationListQuery {
  userId: number | null;
  cursor: number | null;
  limit: number;
  search: string;
  difficulties: Difficulty[];
  tags: string[];
  // Always null for guests: they have no solved / attempted data
  status: NavigationStatus | null;
}

interface NavigationSummary {
  total: number;
  solved: number;
  attempted: number;
}

// ── Query parsing ────────────────────────────────────────────

const parseCsv = (value: unknown): string[] =>
  typeof value === "string"
    ? value
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
    : [];

const parseIntParam = (value: unknown): number | null => {
  if (typeof value !== "string") return null;

  const parsed = parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * Turns the raw query string of GET /problem/navigationList into a clean,
 * validated query. Unknown difficulties / statuses are dropped and the
 * limit is clamped to 1..NAVIGATION_MAX_LIMIT.
 *
 *   cursor      id of the last problem the client already has (exclusive)
 *   limit       page size (default NAVIGATION_DEFAULT_LIMIT)
 *   q           case-insensitive title search
 *   difficulty  comma separated, matches any: easy,medium,hard
 *   tags        comma separated, matches any
 *   status      solved | attempted | unsolved (ignored for guests)
 */
export const parseNavigationListQuery = (
  query: Record<string, unknown>,
  userId: number | null,
): NavigationListQuery => {
  const requestedLimit = parseIntParam(query.limit);
  const limit =
    requestedLimit === null
      ? NAVIGATION_DEFAULT_LIMIT
      : Math.min(Math.max(requestedLimit, 1), NAVIGATION_MAX_LIMIT);

  const status =
    typeof query.status === "string" &&
    (NAVIGATION_STATUSES as readonly string[]).includes(query.status)
      ? (query.status as NavigationStatus)
      : null;

  return {
    userId,
    cursor: parseIntParam(query.cursor),
    limit,
    search: typeof query.q === "string" ? query.q.trim() : "",
    difficulties: parseCsv(query.difficulty).filter((difficulty) =>
      (NAVIGATION_DIFFICULTIES as readonly string[]).includes(difficulty),
    ) as Difficulty[],
    tags: parseCsv(query.tags),
    status: userId ? status : null,
  };
};

/**
 * Reads GET /problem/adjacent: ?id=<problem id> wins, else ?title=<title>
 */
export const parseAdjacentProblemsQuery = (query: Record<string, unknown>) => ({
  id: parseIntParam(query.id),
  title: typeof query.title === "string" ? query.title : null,
});

// ── Filters ──────────────────────────────────────────────────

/**
 * "attempted" = the user has at least one submission for the problem but
 * has not solved it. "unsolved" = the user has never submitted to it.
 */
const buildNavigationFilters = ({
  userId,
  search,
  difficulties,
  tags,
  status,
}: NavigationListQuery): Prisma.ProblemWhereInput[] => {
  const filters: Prisma.ProblemWhereInput[] = [];

  if (search)
    filters.push({ title: { contains: search, mode: "insensitive" } });
  if (difficulties.length) filters.push({ difficulty: { in: difficulties } });
  if (tags.length) filters.push({ tags: { hasSome: tags } });

  if (userId && status === "solved") {
    filters.push({ solvedProblems: { some: { userId } } });
  } else if (userId && status === "attempted") {
    filters.push({ solvedProblems: { none: { userId } } });
    filters.push({ submissions: { some: { userId } } });
  } else if (userId && status === "unsolved") {
    filters.push({ solvedProblems: { none: { userId } } });
    filters.push({ submissions: { none: { userId } } });
  }

  return filters;
};

// ── Per-user data ────────────────────────────────────────────

// Solved / attempted state for just the problems that are being returned
const getProblemStatuses = async (userId: number, problemIds: number[]) => {
  const [solved, submitted] = await Promise.all([
    prisma.solvedProblems.findMany({
      where: { userId, problemId: { in: problemIds } },
      select: { problemId: true },
    }),
    prisma.submission.findMany({
      where: { userId, problemId: { in: problemIds } },
      select: { problemId: true },
      distinct: ["problemId"],
    }),
  ]);

  return {
    solvedIds: new Set(solved.map((row) => row.problemId)),
    attemptedIds: new Set(submitted.map((row) => row.problemId)),
  };
};

// Totals are only needed when the client (re)starts the list, not on every
// "load more" request
const getListTotals = async (
  where: Prisma.ProblemWhereInput,
  userId: number | null,
): Promise<{ total: number; summary: NavigationSummary | null }> => {
  // `where` already carries PUBLIC_PROBLEM (added in getNavigationPage).
  const total = await prisma.problem.count({ where });

  if (!userId) return { total, summary: null };

  const [allProblems, solved, attempted] = await Promise.all([
    prisma.problem.count({ where: PUBLIC_PROBLEM }),
    prisma.solvedProblems.count({ where: { userId } }),
    prisma.problem.count({
      where: {
        ...PUBLIC_PROBLEM,
        solvedProblems: { none: { userId } },
        submissions: { some: { userId } },
      },
    }),
  ]);

  return { total, summary: { total: allProblems, solved, attempted } };
};

// ── Public API ───────────────────────────────────────────────

/**
 * One cursor-paginated page of the Problem List, ordered by problem id
 * ascending (the same order the previous / next arrows walk).
 */
export const getNavigationPage = async (query: NavigationListQuery) => {
  const { userId, cursor, limit } = query;

  // Problems of a running contest are CONTEST_ONLY — they never appear in
  // the list, its totals, or the prev/next walk. PUBLIC_PROBLEM leads the
  // filters so every query built from them inherits it.
  const filters: Prisma.ProblemWhereInput[] = [
    PUBLIC_PROBLEM,
    ...buildNavigationFilters(query),
  ];
  const where: Prisma.ProblemWhereInput = { AND: filters };
  const pageWhere: Prisma.ProblemWhereInput =
    cursor === null ? where : { AND: [...filters, { id: { gt: cursor } }] };

  // One extra row tells us whether another page exists without a count.
  // pageWhere is built from `filters`, which already includes PUBLIC_PROBLEM.
  const rows = await prisma.problem.findMany({
    where: pageWhere,
    orderBy: { id: "asc" },
    take: limit + 1,
    select: { id: true, title: true, difficulty: true, tags: true },
  });

  const hasNextPage = rows.length > limit;
  const page = hasNextPage ? rows.slice(0, limit) : rows;

  const { solvedIds, attemptedIds } =
    userId && page.length > 0
      ? await getProblemStatuses(
          userId,
          page.map((problem) => problem.id),
        )
      : { solvedIds: new Set<number>(), attemptedIds: new Set<number>() };

  const data = page.map((problem) => ({
    ...problem,
    status: userId
      ? solvedIds.has(problem.id)
        ? "solved"
        : attemptedIds.has(problem.id)
          ? "attempted"
          : "unsolved"
      : null,
  }));

  const { total, summary } =
    cursor === null
      ? await getListTotals(where, userId)
      : { total: null, summary: null };

  return {
    data,
    pagination: {
      nextCursor: hasNextPage ? page[page.length - 1].id : null,
      hasNextPage,
      total,
    },
    summary,
  };
};

/**
 * Previous and next problem by id across ALL problems (what the navbar
 * arrows go to), for the problem with this id or, failing that, this title.
 * Either neighbour is null at the ends of the list. Deleted problems just
 * leave gaps in the ids, so the neighbours are the closest existing ids,
 * not id +/- 1.
 */
export const getAdjacentProblemsFor = async (
  id: number | null,
  title: string | null,
) => {
  let current: { id: number; title: string } | null;

  if (id !== null) {
    current = await prisma.problem.findUnique({
      where: { id, ...PUBLIC_PROBLEM },
      select: { id: true, title: true },
    });
  } else if (title) {
    current = await prisma.problem.findFirst({
      where: { title, ...PUBLIC_PROBLEM },
      select: { id: true, title: true },
    });
  } else {
    throw createHttpError(400, "Either id or title is required");
  }

  if (!current) throw createHttpError(404, "Problem not found");

  const [prev, next] = await Promise.all([
    prisma.problem.findFirst({
      where: { ...PUBLIC_PROBLEM, id: { lt: current.id } },
      orderBy: { id: "desc" },
      select: { id: true, title: true },
    }),
    prisma.problem.findFirst({
      where: { ...PUBLIC_PROBLEM, id: { gt: current.id } },
      orderBy: { id: "asc" },
      select: { id: true, title: true },
    }),
  ]);

  return { current, prev, next };
};
