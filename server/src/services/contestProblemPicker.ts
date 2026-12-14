import prisma from "../configs/db.js";
import { ContestDifficulty, DIFFICULTIES } from "../configs/contestConfig.js";
import { ProblemCandidate, selectBucket } from "../utils/contestProblemSelection.js";

// ─── contestProblemPicker ────────────────────────────────────────────────
//
// The database half of problem picking (the selection rules themselves are
// pure and live in utils/contestProblemSelection.ts). For each difficulty
// it loads the eligible problems — PUBLIC, and not already part of a
// contest that hasn't ended yet, so nothing can be double-booked — along
// with when each one last appeared in a contest, then hands them to
// selectBucket (least-recently-used first, tag-diverse).
//
// There is no fixed "not used in the last N days" window: recency is
// simply the sort order, so a small bank degrades gracefully by reusing
// the oldest problems instead of failing.

export interface PickedProblem {
  id: number;
  difficulty: ContestDifficulty;
}

export interface ProblemEnvelope {
  easy: number;
  medium: number;
  hard: number;
}

async function loadLastUsedAt(problemIds: number[]): Promise<Map<number, number>> {
  if (problemIds.length === 0) return new Map();

  const usages = await prisma.contestProblem.findMany({
    where: { problemId: { in: problemIds } },
    select: { problemId: true, contest: { select: { startTime: true } } },
  });

  const lastUsedAt = new Map<number, number>();
  for (const usage of usages) {
    const startedAt = usage.contest.startTime.getTime();
    if (startedAt > (lastUsedAt.get(usage.problemId) ?? 0)) {
      lastUsedAt.set(usage.problemId, startedAt);
    }
  }
  return lastUsedAt;
}

export async function pickContestProblems(envelope: ProblemEnvelope): Promise<PickedProblem[]> {
  const bookedIds = await prisma.contestProblem
    .findMany({
      where: { contest: { status: { not: "ENDED" } } },
      select: { problemId: true },
    })
    .then((rows) => rows.map((r) => r.problemId));

  const picked: PickedProblem[] = [];

  for (const difficulty of DIFFICULTIES) {
    const count = envelope[difficulty];
    if (count === 0) continue;

    const rows = await prisma.problem.findMany({
      where: {
        difficulty,
        visibility: "PUBLIC",
        id: { notIn: [...bookedIds, ...picked.map((p) => p.id)] },
      },
      select: { id: true, difficulty: true, tags: true },
    });

    const lastUsedAt = await loadLastUsedAt(rows.map((r) => r.id));
    const candidates: ProblemCandidate[] = rows.map((r) => ({
      id: r.id,
      difficulty: r.difficulty,
      tags: r.tags,
      lastUsedAt: lastUsedAt.get(r.id) ?? 0,
    }));

    for (const chosen of selectBucket(candidates, count)) {
      picked.push({ id: chosen.id, difficulty });
    }
  }

  return picked;
}
