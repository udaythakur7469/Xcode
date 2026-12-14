import { Queue } from "bullmq";
import { redisConnection } from "../configs/redisConfig.js";
import {
  MIDPOINT_FRACTION,
  FREEZE_FRACTION,
  SETTLEMENT_GRACE_MS,
} from "../configs/contestConfig.js";

// ─── contestLifecycleQueue ───────────────────────────────────────────────
//
// Each contest gets its own start/midpoint/freeze/end/settle jobs scheduled
// as *delayed* jobs the moment it's created — BullMQ's own delay mechanism
// wakes each one at the right time, so precision isn't capped at a poll
// interval. These jobs are the precise trigger; contestReconcilerService.ts
// is the safety net that drives the same transitions from the database
// timestamps if Redis ever loses or fails one. See
// CONTEST_SYSTEM_EXPLAINED.md §5.

export type ContestLifecycleStage =
  | "start"
  | "midpoint"
  | "freeze"
  | "end"
  | "settle";

export interface ContestLifecycleJobData {
  contestId: number;
  stage: ContestLifecycleStage;
}

export const contestLifecycleQueue = new Queue<ContestLifecycleJobData>(
  "contest-lifecycle",
  {
    connection: redisConnection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 5000 },
      removeOnComplete: { count: 200 },
      removeOnFail: { count: 500 },
    },
  },
);

export const lifecycleJobId = (
  contestId: number,
  stage: ContestLifecycleStage,
): string => `contest-${contestId}-${stage}`;

/** When each stage is due, as epoch ms. Pure — shared with the reconciler. */
export function lifecycleStageTimes(contest: {
  startTime: Date;
  endTime: Date;
}): Record<ContestLifecycleStage, number> {
  const start = contest.startTime.getTime();
  const end = contest.endTime.getTime();
  const duration = end - start;
  return {
    start,
    midpoint: start + duration * MIDPOINT_FRACTION,
    freeze: start + duration * FREEZE_FRACTION,
    end,
    settle: end + SETTLEMENT_GRACE_MS,
  };
}

const STAGE_ORDER: ContestLifecycleStage[] = [
  "start",
  "midpoint",
  "freeze",
  "end",
  "settle",
];

/** Adds every stage in a single call, so scheduling can't be left half-done by a crash between adds. */
export async function scheduleContestLifecycle(params: {
  contestId: number;
  startTime: Date;
  endTime: Date;
}): Promise<void> {
  const { contestId } = params;
  const now = Date.now();
  const times = lifecycleStageTimes(params);

  await contestLifecycleQueue.addBulk(
    STAGE_ORDER.map((stage) => ({
      name: stage,
      data: { contestId, stage },
      opts: {
        delay: Math.max(0, times[stage] - now),
        jobId: lifecycleJobId(contestId, stage), // stable id — reschedule-safe
      },
    })),
  );
}

const LIVE_STATES = new Set([
  "waiting",
  "active",
  "delayed",
  "prioritized",
  "waiting-children",
]);

/**
 * Makes sure a stage's job exists and can still run. A job id that already
 * exists in ANY state blocks a plain add(), so a failed or finished job is
 * removed first — otherwise a retry could never be scheduled.
 */
export async function ensureLifecycleJob(
  contestId: number,
  stage: ContestLifecycleStage,
  runAt: Date,
): Promise<"existing" | "added"> {
  const jobId = lifecycleJobId(contestId, stage);
  const existing = await contestLifecycleQueue.getJob(jobId);

  if (existing) {
    const state = await existing.getState();
    if (LIVE_STATES.has(state)) return "existing";
    await existing.remove();
  }

  await contestLifecycleQueue.add(
    stage,
    { contestId, stage },
    { delay: Math.max(0, runAt.getTime() - Date.now()), jobId },
  );
  return "added";
}