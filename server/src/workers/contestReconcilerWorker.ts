import { Worker } from "bullmq";
import { redisConnection } from "../configs/redisConfig.js";
import { reconcileContests } from "../services/contestReconcilerService.js";
import logger from "../configs/loggerConfig.js";

// ─── contestReconcilerWorker ─────────────────────────────────────────────
//
// Runs the reconciler on the contest-reconciler queue's 30 second cadence.
// Concurrency 1: two reconciles at once would only duplicate work the
// compare-and-set transitions already make harmless.

const contestReconcilerWorker = new Worker(
  "contest-reconciler",
  async () => {
    await reconcileContests();
  },
  { connection: redisConnection, concurrency: 1 },
);

contestReconcilerWorker.on("failed", (job, err) => {
  logger.error(`[contestReconcilerWorker] Run ${job?.id} failed: ${err.message}`);
});

export default contestReconcilerWorker;
