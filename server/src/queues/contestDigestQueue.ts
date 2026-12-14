import { Queue } from "bullmq";
import { redisConnection } from "../configs/redisConfig.js";
import { DIGEST_CRON, DIGEST_TIMEZONE } from "../configs/contestConfig.js";

// ─── contestDigestQueue ──────────────────────────────────────────────────
//
// One repeatable job, every day at 12:00 AM IST, that sends the daily
// contest digest (contestDigestService.ts). The cron pattern carries its
// own timezone, so the schedule is "midnight in India" regardless of the
// server's clock. Same registration pattern as the scheduler's.

export const contestDigestQueue = new Queue("contest-digest", {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 60 * 1000 },
    removeOnComplete: { count: 30 },
    removeOnFail: { count: 30 },
  },
});

export async function startContestDigestRepeatable() {
  await contestDigestQueue.add(
    "send-digest",
    {},
    {
      repeat: { pattern: DIGEST_CRON, tz: DIGEST_TIMEZONE },
      jobId: "contest-digest-repeatable", // stable id — avoids duplicate repeat schedules across restarts
    },
  );
}
