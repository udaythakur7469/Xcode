import { Queue } from "bullmq";
import { ContestEmailKind } from "@prisma/client";
import { redisConnection } from "../configs/redisConfig.js";
import {
  REMINDER_LEAD_MS,
  isContestUserEmailEnabled,
} from "../configs/contestConfig.js";

// ─── contestEmailQueue ───────────────────────────────────────────────────
//
// Registration, reminder and result emails never run inside a request or a contest job.
// A contest schedules ONE delayed "reminder-fanout" job at creation and one
// "result-fanout" job after settlement; each fans out into one small "send"
// job per recipient, and the worker's rate limiter paces those. Per-user
// jobs mean a single bad address or a Mailtrap hiccup retries on its own
// without touching anyone else's email. A registration confirmation skips
// the fan-out and goes straight in as a single "send" job.

export type ContestEmailJobData =
  | { type: "reminder-fanout"; contestId: number }
  | { type: "result-fanout"; contestId: number }
  | { type: "send"; contestId: number; userId: number; kind: ContestEmailKind };

export const contestEmailQueue = new Queue<ContestEmailJobData>("contest-email", {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: { count: 1000 },
    removeOnFail: { count: 1000 },
  },
});

export const reminderJobId = (contestId: number): string => `contest-${contestId}-reminder`;
export const resultJobId = (contestId: number): string => `contest-${contestId}-results`;
export const sendJobId = (contestId: number, userId: number, kind: ContestEmailKind): string =>
  `contest-${contestId}-email-${kind.toLowerCase()}-${userId}`;

/** Queues the reminder fan-out to fire REMINDER_LEAD_MS before the contest starts. */
export async function scheduleContestReminder(contestId: number, startTime: Date): Promise<"added" | "existing" | "skipped"> {
  const now = Date.now();
  if (startTime.getTime() <= now) return "skipped";

  const jobId = reminderJobId(contestId);
  const existing = await contestEmailQueue.getJob(jobId);
  if (existing) {
    if ((await existing.getState()) !== "failed") return "existing";
    await existing.remove();
  }

  await contestEmailQueue.add(
    "reminder-fanout",
    { type: "reminder-fanout", contestId },
    { delay: Math.max(0, startTime.getTime() - REMINDER_LEAD_MS - now), jobId },
  );
  return "added";
}

export async function enqueueResultEmails(contestId: number): Promise<void> {
  const jobId = resultJobId(contestId);
  const existing = await contestEmailQueue.getJob(jobId);
  if (existing) {
    if ((await existing.getState()) !== "failed") return;
    await existing.remove();
  }
  await contestEmailQueue.add(
    "result-fanout",
    { type: "result-fanout", contestId },
    { jobId },
  );
}

/** Queues the "you're in" confirmation for one user, right after they register. */
export async function enqueueRegistrationEmail(
  contestId: number,
  userId: number,
): Promise<void> {
  if (!isContestUserEmailEnabled()) return;

  await contestEmailQueue.add(
    "send",
    { type: "send", contestId, userId, kind: "REGISTRATION" },
    { jobId: sendJobId(contestId, userId, "REGISTRATION") },
  );
}
