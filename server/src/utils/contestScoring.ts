import { WRONG_SUBMISSION_PENALTY_MINS } from "../configs/contestConfig.js";
import { minutesSinceStart } from "./contestRules.js";

// ─── contestScoring ──────────────────────────────────────────────────────
//
// Turns a participant's raw ContestSubmission rows into their standing —
// points, solved count and penalty — as a pure fold. ContestSubmission is
// the source of truth; the ContestParticipant columns are just a cache of
// this function's output, rewritten from scratch every time (see
// contestStandingsService.ts), so the result never depends on the order
// jobs were processed in, how many times one was retried, or whether two
// ran at once.
//
// Ranking convention: total points descending, then penalty ascending.
// Penalty per solved problem = whole minutes from contest start to the
// FIRST accepted submission + 10 minutes per wrong submission made before
// it. Unsolved problems contribute nothing.

export interface ScoringProblem {
  id: number;
  label: string;
  points: number;
}

export interface ScoringSubmission {
  id: number;
  contestProblemId: number;
  isAccepted: boolean;
  submittedAt: Date;
}

export interface ProblemSolve {
  contestProblemId: number;
  label: string;
  points: number;
  submittedAtMins: number;
  wrongBefore: number;
  penaltyMins: number;
}

export interface ParticipantStanding {
  solvedCount: number;
  totalPoints: number;
  penaltyMins: number;
  solves: ProblemSolve[];
}

/** Total order on submissions: exact timestamp first, row id as the tiebreak. */
export function compareSubmissions(
  a: Pick<ScoringSubmission, "id" | "submittedAt">,
  b: Pick<ScoringSubmission, "id" | "submittedAt">,
): number {
  const byTime = a.submittedAt.getTime() - b.submittedAt.getTime();
  return byTime !== 0 ? byTime : a.id - b.id;
}

export function deriveStanding(
  contestStart: Date,
  problems: ScoringProblem[],
  submissions: ScoringSubmission[],
): ParticipantStanding {
  const problemById = new Map(problems.map((p) => [p.id, p]));
  const byProblem = new Map<number, ScoringSubmission[]>();

  for (const submission of submissions) {
    if (!problemById.has(submission.contestProblemId)) continue;
    const list = byProblem.get(submission.contestProblemId) ?? [];
    list.push(submission);
    byProblem.set(submission.contestProblemId, list);
  }

  const solves: ProblemSolve[] = [];

  for (const [contestProblemId, list] of byProblem) {
    const ordered = [...list].sort(compareSubmissions);
    const firstAcceptIndex = ordered.findIndex((s) => s.isAccepted);
    if (firstAcceptIndex === -1) continue;

    const problem = problemById.get(contestProblemId)!;
    const accepted = ordered[firstAcceptIndex];
    const submittedAtMins = minutesSinceStart(contestStart, accepted.submittedAt);
    // Everything ahead of the first accept in submission order is, by
    // construction, a wrong submission made before the solve.
    const wrongBefore = firstAcceptIndex;

    solves.push({
      contestProblemId,
      label: problem.label,
      points: problem.points,
      submittedAtMins,
      wrongBefore,
      penaltyMins: submittedAtMins + wrongBefore * WRONG_SUBMISSION_PENALTY_MINS,
    });
  }

  solves.sort((a, b) => a.label.localeCompare(b.label));

  return {
    solvedCount: solves.length,
    totalPoints: solves.reduce((sum, s) => sum + s.points, 0),
    penaltyMins: solves.reduce((sum, s) => sum + s.penaltyMins, 0),
    solves,
  };
}

// ── Ranking ───────────────────────────────────────────────────────────────

export interface RankableRow {
  totalPoints: number;
  penaltyMins: number;
}

/** Negative when `a` places ahead of `b`. */
export function compareStandings(a: RankableRow, b: RankableRow): number {
  if (a.totalPoints !== b.totalPoints) return b.totalPoints - a.totalPoints;
  return a.penaltyMins - b.penaltyMins;
}

/**
 * Competition ranking ("1224"): rows with identical points AND penalty
 * share a rank, and the next rank skips past them. Returns the rows sorted
 * best-first, each with its rank.
 */
export function assignSharedRanks<T extends RankableRow>(rows: T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort(compareStandings);
  const ranked: (T & { rank: number })[] = [];

  sorted.forEach((row, index) => {
    const previous = ranked[index - 1];
    const rank =
      previous && compareStandings(previous, row) === 0 ? previous.rank : index + 1;
    ranked.push({ ...row, rank });
  });

  return ranked;
}

// ── First accept ──────────────────────────────────────────────────────────

export interface AcceptedSubmission {
  id: number;
  userId: number;
  contestProblemId: number;
  submittedAt: Date;
}

/**
 * The first accepted submission per problem, contest-wide, decided purely
 * by when each request reached the server — not by which job happened to
 * finish first. Returns problemId -> the winning submission.
 */
export function pickFirstAccepts<T extends AcceptedSubmission>(accepted: T[]): Map<number, T> {
  const winners = new Map<number, T>();

  for (const submission of accepted) {
    const current = winners.get(submission.contestProblemId);
    if (!current || compareSubmissions(submission, current) < 0) {
      winners.set(submission.contestProblemId, submission);
    }
  }

  return winners;
}
