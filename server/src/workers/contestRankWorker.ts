import { Worker, Job } from "bullmq";
import { redisConnection } from "../configs/redisConfig.js";
import { ContestRankJobData } from "../queues/contestRankQueue.js";
import { refreshContestRanks } from "../services/contestRankService.js";
import logger from "../configs/loggerConfig.js";

// ─── contestRankWorker ───────────────────────────────────────────────────
//
// Thin shell around refreshContestRanks — the logic lives in
// contestRankService.ts. See contestRankQueue.ts for why refreshes are
// coalesced.

const contestRankWorker = new Worker<ContestRankJobData>(
  "contest-rank",
  async (job: Job<ContestRankJobData>) => {
    await refreshContestRanks(job.data.contestId);
  },
  { connection: redisConnection, concurrency: 2 },
);

contestRankWorker.on("failed", (job, err) => {
  logger.error(`[contestRankWorker] Job ${job?.id} failed: ${err.message}`);
});

export default contestRankWorker;
