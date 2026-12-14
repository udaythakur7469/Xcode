import { Queue } from "bullmq";
import { Difficulty, SubmissionStatus } from "@prisma/client";
import { redisConnection } from "../configs/redisConfig.js";

export interface StatsJobData {
  userId: number;
  problemId: number;
  difficulty: Difficulty;
  submissionStatus: SubmissionStatus;
  code: string;
  language: string;
  runtimeInMilliseconds: number;
  memoryInMegabytes: number;
  testCasesPassed: number;
  totalTestCases: number;
  // Unique per judged submission (generated in submitCode) and used as the
  // BullMQ jobId too. updateStatistics() stores it on the Submission row,
  // so a retried job finds the row already there and does nothing twice.
  idempotencyKey: string;
  // ISO timestamp of when the submit request reached the server. Contest
  // scoring uses this — not the time the job happens to be processed — so
  // queue lag can never shift a penalty or push a submission past the end.
  receivedAt: string;
  // Only present when the submission was made from inside a live contest
  // workspace — see submissionController.ts's submitCode. Absent for
  // every normal, non-contest submission, and for practice submissions
  // against an ENDED contest (those are treated as ordinary submissions
  // on purpose — see CONTEST_SYSTEM_EXPLAINED.md's practice-mode notes).
  // Note there's no submissionId here: the Submission row doesn't exist
  // yet at enqueue time — updateStatistics() creates it and hands its id
  // back to statsWorker.ts, which is what actually calls
  // recordContestSubmission with it.
  contestId?: number;
  contestProblemId?: number;
}

export const statsQueue = new Queue<StatsJobData>("stats-updates", {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 5,
    backoff: {
      type: "exponential",
      delay: 2000, // retries at 2s, 4s, 8s, 16s, 32s
    },
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 500 },
  },
});

export async function enqueueStatsUpdate(data: StatsJobData): Promise<void> {
  // The idempotency key doubles as the job id, so enqueueing the same
  // judged submission twice can never create two jobs.
  await statsQueue.add("update-stats", data, { jobId: data.idempotencyKey });
}

/**
 * How many not-yet-finished stats jobs belong to this contest. Settlement
 * waits for this to reach zero so a submission received before the end but
 * still queued is counted in the final results.
 */
export async function countPendingContestStats(
  contestId: number,
): Promise<number> {
  const jobs = await statsQueue.getJobs([
    "waiting",
    "active",
    "delayed",
    "prioritized",
  ]);
  return jobs.filter((job) => job.data.contestId === contestId).length;
}
