import { Queue } from "bullmq";
import { redisConnection } from "../configs/redisConfig.js";
import { RANK_REFRESH_BUCKET_MS, RANK_REFRESH_DELAY_MS } from "../configs/contestConfig.js";

// ─── contestRankQueue ────────────────────────────────────────────────────
//
// Coalesces rank refreshes. Every scored submission asks for one, but the
// job id carries a time bucket, so any number of requests inside the same
// bucket collapse into a single delayed job — a contest-start rush of
// accepted submissions costs a handful of refreshes, not one per
// submission. The delay lets the burst finish landing before the refresh
// reads the board.

export interface ContestRankJobData {
  contestId: number;
}

export const contestRankQueue = new Queue<ContestRankJobData>("contest-rank", {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 1000 },
    removeOnComplete: true,
    removeOnFail: { count: 100 },
  },
});

export async function enqueueRankRefresh(contestId: number): Promise<void> {
  const bucket = Math.floor(Date.now() / RANK_REFRESH_BUCKET_MS);
  await contestRankQueue.add(
    "refresh-ranks",
    { contestId },
    { delay: RANK_REFRESH_DELAY_MS, jobId: `contest-${contestId}-rank-${bucket}` },
  );
}
