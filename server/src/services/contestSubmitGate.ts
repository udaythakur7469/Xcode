import prisma from "../configs/db.js";
import redis from "../configs/redisConfig.js";
import logger from "../configs/loggerConfig.js";
import { CONTEST_SUBMIT_COOLDOWN_SECONDS } from "../configs/contestConfig.js";
import {
  ContestAccessDecision,
  ContestSubmitMode,
  decideContestRun,
  decideContestSubmit,
} from "../utils/contestRules.js";

// ─── contestSubmitGate ───────────────────────────────────────────────────
//
// The single place a contest-flavoured run/submit request is checked before
// the (unchanged) judging pipeline sees it. It loads the contest, the
// contest problem and the user's registration, hands them to the pure rules
// in utils/contestRules.ts, and — for scored submissions only — applies the
// per-user submit cooldown. submitCode and runCode just act on the answer:
//
//   rejected → respond with the error, judge nothing, store nothing.
//   contest  → judge it and attach the contest context for scoring.
//   practice → judge it as an ordinary submission.
//
// A request that gets "contest" or "practice" is also what unlocks access to
// a CONTEST_ONLY problem — it's the only way past the public visibility
// filter — and the caller must still confirm the problem it fetched is the
// one this contest problem refers to (ContestProblemRef.problemId).

export interface ContestProblemRef {
  id: number;
  contestId: number;
  problemId: number;
}

export interface ContestAccessResult {
  decision: ContestAccessDecision;
  contestProblem?: ContestProblemRef;
}

const INVALID_CONTEST: ContestAccessResult = {
  decision: {
    kind: "rejected",
    httpStatus: 400,
    code: "PROBLEM_MISMATCH",
    error: "Invalid contest or contest problem",
  },
};

async function loadContestAccessContext(userId: number, contestId: number, contestProblemId: number) {
  const [contest, contestProblem, participant] = await Promise.all([
    prisma.contest.findUnique({ where: { id: contestId }, select: { status: true, startTime: true, endTime: true } }),
    prisma.contestProblem.findUnique({ where: { id: contestProblemId }, select: { id: true, contestId: true, problemId: true } }),
    prisma.contestParticipant.findUnique({ where: { contestId_userId: { contestId, userId } }, select: { id: true } }),
  ]);

  if (!contest || !contestProblem || contestProblem.contestId !== contestId) return null;
  return { contest, contestProblem, isRegistered: participant !== null };
}

/**
 * One scored submission per user per problem every few seconds — protects
 * the judge from a button held down at contest start. Fails open: if Redis
 * is unreachable the submission goes through rather than being blocked.
 */
async function claimSubmitCooldown(
  contestId: number,
  userId: number,
  contestProblemId: number,
): Promise<ContestAccessDecision | null> {
  const key = `contest:cooldown:${contestId}:${userId}:${contestProblemId}`;
  try {
    const acquired = await redis.set(key, "1", "EX", CONTEST_SUBMIT_COOLDOWN_SECONDS, "NX");
    if (acquired) return null;

    const ttl = await redis.ttl(key);
    const retryAfterSeconds = ttl > 0 ? ttl : CONTEST_SUBMIT_COOLDOWN_SECONDS;
    return {
      kind: "rejected",
      httpStatus: 429,
      code: "COOLDOWN",
      error: `Please wait ${retryAfterSeconds}s before submitting this problem again`,
      retryAfterSeconds,
    };
  } catch (err) {
    logger.error(`[contestSubmitGate] Cooldown check failed, allowing the submission: ${(err as Error).message}`);
    return null;
  }
}

export async function resolveContestSubmitAccess(params: {
  userId: number;
  contestId: number;
  contestProblemId: number;
  mode: ContestSubmitMode;
  now: Date;
}): Promise<ContestAccessResult> {
  const { userId, contestId, contestProblemId, mode, now } = params;

  const loaded = await loadContestAccessContext(userId, contestId, contestProblemId);
  if (!loaded) return INVALID_CONTEST;

  const decision = decideContestSubmit({ mode, contest: loaded.contest, isRegistered: loaded.isRegistered, now });

  if (decision.kind === "contest") {
    const blocked = await claimSubmitCooldown(contestId, userId, contestProblemId);
    if (blocked) return { decision: blocked, contestProblem: loaded.contestProblem };
  }

  return { decision, contestProblem: loaded.contestProblem };
}

/** Run (test-case) requests: same checks, no mode and no cooldown — the contest clock decides. */
export async function resolveContestRunAccess(params: {
  userId: number;
  contestId: number;
  contestProblemId: number;
  now: Date;
}): Promise<ContestAccessResult> {
  const { userId, contestId, contestProblemId, now } = params;

  const loaded = await loadContestAccessContext(userId, contestId, contestProblemId);
  if (!loaded) return INVALID_CONTEST;

  return {
    decision: decideContestRun({ contest: loaded.contest, isRegistered: loaded.isRegistered, now }),
    contestProblem: loaded.contestProblem,
  };
}
