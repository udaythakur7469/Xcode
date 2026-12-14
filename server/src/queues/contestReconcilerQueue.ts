import { Queue } from "bullmq";
import { redisConnection } from "../configs/redisConfig.js";
import { RECONCILER_INTERVAL_MS } from "../configs/contestConfig.js";

// ─── contestReconcilerQueue ──────────────────────────────────────────────
//
// A single repeatable job, every 30 seconds, that runs the reconciler
// (contestReconcilerService.ts) — the database-driven safety net under the
// delayed lifecycle jobs. Same registration pattern as the scheduler's.

export const contestReconcilerQueue = new Queue("contest-reconciler", {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: true,
    removeOnFail: { count: 50 },
  },
});

export async function startContestReconcilerRepeatable() {
  await contestReconcilerQueue.add(
    "reconcile-contests",
    {},
    {
      repeat: { every: RECONCILER_INTERVAL_MS },
      jobId: "contest-reconciler-repeatable", // stable id — avoids duplicate repeat schedules across restarts
    },
  );
}
