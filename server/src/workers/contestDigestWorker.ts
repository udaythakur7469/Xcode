import { Worker } from "bullmq";
import { redisConnection } from "../configs/redisConfig.js";
import { sendContestDigest } from "../services/contestDigestService.js";
import logger from "../configs/loggerConfig.js";

// ─── contestDigestWorker ─────────────────────────────────────────────────
//
// Sends the daily digest at midnight IST. The job retries with backoff if
// the mail provider fails; contestDigestService.ts guarantees a retry can't
// produce a second email for the same day.

const contestDigestWorker = new Worker(
  "contest-digest",
  async () => {
    await sendContestDigest();
  },
  { connection: redisConnection, concurrency: 1 },
);

contestDigestWorker.on("failed", (job, err) => {
  logger.error(`[contestDigestWorker] Run ${job?.id} failed: ${err.message}`);
});

export default contestDigestWorker;
