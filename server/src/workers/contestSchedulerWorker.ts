import { Worker } from "bullmq";
import { ContestType } from "@prisma/client";
import { redisConnection } from "../configs/redisConfig.js";
import { ensureNextContest } from "../services/contestSchedulerService.js";
import logger from "../configs/loggerConfig.js";

// ─── contestSchedulerWorker ──────────────────────────────────────────────
//
// Fires every five minutes (see contestSchedulerQueue.ts) and makes sure
// the next occurrence of every contest type exists. The actual work —
// date maths, generation, scheduling, issue reporting — lives in
// contestSchedulerService.ts and the pure utils/contestSchedule.ts.

const CONTEST_TYPES: ContestType[] = ["DAILY", "WEEKLY", "BIWEEKLY", "MONTHLY"];

const contestSchedulerWorker = new Worker(
  "contest-scheduler",
  async () => {
    const now = new Date();
    for (const type of CONTEST_TYPES) {
      await ensureNextContest(type, now);
    }
  },
  { connection: redisConnection, concurrency: 1 },
);

contestSchedulerWorker.on("failed", (job, err) => {
  logger.error(
    `[contestSchedulerWorker] Job ${job?.id} failed: ${err.message}`,
  );
});

export default contestSchedulerWorker;
