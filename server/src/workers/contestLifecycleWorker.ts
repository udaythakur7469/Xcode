import { Worker, Job } from "bullmq";
import { redisConnection } from "../configs/redisConfig.js";
import { ContestLifecycleJobData } from "../queues/contestLifecycleQueue.js";
import {
  captureMidpoint,
  endContest,
  freezeContest,
  startContest,
} from "../services/contestLifecycleService.js";
import { settleContest } from "../services/contestSettlementService.js";
import { reportContestIssue } from "../services/contestIssueService.js";
import logger from "../configs/loggerConfig.js";

// ─── contestLifecycleWorker ──────────────────────────────────────────────
//
// One job per (contest, stage) — see contestLifecycleQueue.ts. This is a
// thin dispatcher: every stage is implemented, and made idempotent, in
// contestLifecycleService.ts (start / midpoint / freeze / end) and
// contestSettlementService.ts (settle). A job that exhausts its retries is
// recorded as an issue for the daily digest; the reconciler independently
// retries whatever is still undone. See CONTEST_SYSTEM_EXPLAINED.md §5.

const contestLifecycleWorker = new Worker<ContestLifecycleJobData>(
  "contest-lifecycle",
  async (job: Job<ContestLifecycleJobData>) => {
    const { contestId, stage } = job.data;
    switch (stage) {
      case "start":
        await startContest(contestId);
        return;
      case "midpoint":
        await captureMidpoint(contestId);
        return;
      case "freeze":
        await freezeContest(contestId);
        return;
      case "end":
        await endContest(contestId);
        return;
      case "settle":
        await settleContest(contestId);
        return;
    }
  },
  { connection: redisConnection, concurrency: 3 },
);

contestLifecycleWorker.on("failed", (job, err) => {
  logger.error(
    `[contestLifecycleWorker] Job ${job?.id} (${job?.data?.stage}) failed: ${err.message}`,
  );

  const exhausted = job && job.attemptsMade >= (job.opts.attempts ?? 1);
  if (!exhausted) return;

  const { contestId, stage } = job.data;
  void reportContestIssue({
    kind: stage === "settle" ? "SETTLEMENT_FAILED" : "LIFECYCLE_FAILED",
    severity: "CRITICAL",
    contestId,
    message: `The "${stage}" step failed after ${job.attemptsMade} attempts: ${err.message}`,
    details: { stage, attempts: job.attemptsMade },
  });
});

export default contestLifecycleWorker;
