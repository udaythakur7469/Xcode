import prisma from "../configs/db.js";
import logger from "../configs/loggerConfig.js";
import { enqueueRankRefresh } from "../queues/contestRankQueue.js";
import { minutesSinceStart } from "../utils/contestRules.js";
import { recomputeParticipantStanding } from "./contestStandingsService.js";

// ─── contestSubmissionService ────────────────────────────────────────────
//
// This is where a normal, already-judged Submission gets contest
// bookkeeping bolted on — called from statsWorker.ts, after the core
// stats-updating logic runs, exactly the same way for a contest submission
// as any other. The run/submit pipeline itself never branches for
// contests; only this one extra step does. See
// CONTEST_SYSTEM_EXPLAINED.md §9 and §12.
//
// Everything here is safe to run twice. The ContestSubmission row is an
// upsert on its unique submissionId, and the participant's standing is
// then REBUILT from all of their rows (contestStandingsService.ts) rather
// than incremented — so a retried stats job, a reordered job, or two jobs
// for the same user at once all converge on the same standing.
//
// "First to solve" is deliberately not decided here: whoever's job
// finishes first is not necessarily whoever submitted first. Settlement
// decides it from the exact submission timestamps — see
// contestSettlementService.ts.

export interface RecordContestSubmissionParams {
  submissionId: number;
  userId: number;
  contestId: number;
  contestProblemId: number;
  isAccepted: boolean;
  // When the submit request reached the server — NOT when this job ran.
  submittedAt: Date;
}

export async function recordContestSubmission(
  params: RecordContestSubmissionParams,
) {
  const {
    submissionId,
    userId,
    contestId,
    contestProblemId,
    isAccepted,
    submittedAt,
  } = params;

  const [contest, contestProblem, participant] = await Promise.all([
    prisma.contest.findUnique({ where: { id: contestId } }),
    prisma.contestProblem.findUnique({ where: { id: contestProblemId } }),
    prisma.contestParticipant.findUnique({
      where: { contestId_userId: { contestId, userId } },
    }),
  ]);

  if (!contest || !contestProblem || !participant) {
    logger.error(
      `[contestSubmissionService] Missing contest/problem/participant for submission ${submissionId} — skipping contest bookkeeping.`,
    );
    return;
  }

  // Defence in depth — submitCode already refuses anything outside the
  // contest window, but the worker is the last step before points move.
  if (submittedAt < contest.startTime || submittedAt >= contest.endTime) {
    logger.warn(
      `[contestSubmissionService] Submission ${submissionId} falls outside contest ${contestId}'s window — not scored.`,
    );
    return;
  }

  await prisma.contestSubmission.upsert({
    where: { submissionId },
    create: {
      contestId,
      contestProblemId,
      userId,
      submissionId,
      submittedAtMins: minutesSinceStart(contest.startTime, submittedAt),
      isAccepted,
      submittedAt,
    },
    update: {},
  });

  const standingChanged = await recomputeParticipantStanding(contestId, userId);
  if (standingChanged) {
    await enqueueRankRefresh(contestId);
  }
}
