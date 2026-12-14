import { Worker, Job } from "bullmq";
import { redisConnection } from "../configs/redisConfig.js";
import { EMAIL_SEND_LIMIT } from "../configs/contestConfig.js";
import { ContestEmailJobData } from "../queues/contestEmailQueue.js";
import { fanOutContestEmails, sendContestEmailToUser } from "../services/contestEmailService.js";
import { reportContestIssue } from "../services/contestIssueService.js";
import logger from "../configs/loggerConfig.js";

// ─── contestEmailWorker ──────────────────────────────────────────────────
//
// Runs the contest-email queue: the two fan-out jobs and the per-recipient
// send jobs. The limiter paces sends across the whole worker, so a result
// email to a few thousand participants trickles out instead of hammering
// the mail provider. See contestEmailQueue.ts and contestEmailService.ts.

const contestEmailWorker = new Worker<ContestEmailJobData>(
  "contest-email",
  async (job: Job<ContestEmailJobData>) => {
    const data = job.data;
    switch (data.type) {
      case "reminder-fanout":
        await fanOutContestEmails(data.contestId, "REMINDER");
        return;
      case "result-fanout":
        await fanOutContestEmails(data.contestId, "RESULT");
        return;
      case "send":
        await sendContestEmailToUser({ contestId: data.contestId, userId: data.userId, kind: data.kind });
        return;
    }
  },
  {
    connection: redisConnection,
    concurrency: 5,
    limiter: { max: EMAIL_SEND_LIMIT.max, duration: EMAIL_SEND_LIMIT.duration },
  },
);

contestEmailWorker.on("failed", (job, err) => {
  logger.error(`[contestEmailWorker] Job ${job?.id} failed: ${err.message}`);

  // Only the final failure is worth recording. Per-recipient failures for
  // one contest fold into a single issue with an occurrence count.
  const exhausted = job && job.attemptsMade >= (job.opts.attempts ?? 1);
  if (exhausted) {
    void reportContestIssue({
      kind: "EMAIL_FAILED",
      severity: "WARNING",
      contestId: job.data.contestId,
      message: `A ${job.data.type} email job failed after ${job.attemptsMade} attempts: ${err.message}`,
      details: { jobType: job.data.type },
    });
  }
});

export default contestEmailWorker;
