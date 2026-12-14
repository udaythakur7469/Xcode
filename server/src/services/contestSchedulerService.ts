import { ContestType } from "@prisma/client";
import prisma from "../configs/db.js";
import logger from "../configs/loggerConfig.js";
import { scheduleContestLifecycle } from "../queues/contestLifecycleQueue.js";
import { scheduleContestReminder } from "../queues/contestEmailQueue.js";
import { getNextOccurrence, slugFor, titleFor } from "../utils/contestSchedule.js";
import { EmptyProblemPoolError, generateContest, isSlugConflict } from "./contestGeneratorService.js";
import { reportContestIssue, resolveContestIssue } from "./contestIssueService.js";

// ─── contestSchedulerService ─────────────────────────────────────────────
//
// "Does the next occurrence of this contest type exist yet? If not, make
// it." Called for every type by contestSchedulerWorker.ts. Each type is
// handled independently — one type failing (say, an empty problem pool for
// Monthly) is reported and never stops the others from being created.

export type EnsureContestOutcome = "exists" | "created" | "skipped";

export async function ensureNextContest(type: ContestType, now: Date): Promise<EnsureContestOutcome> {
  const startTime = getNextOccurrence(type, now);
  const slug = slugFor(type, startTime);

  // Idempotent — the unique slug means a job that fires twice (or a second
  // worker instance) can never double-create the same occurrence.
  const existing = await prisma.contest.findUnique({ where: { slug }, select: { id: true } });
  if (existing) return "exists";

  const sequenceNumber = (await prisma.contest.count({ where: { type } })) + 1;
  const title = titleFor(type, startTime, sequenceNumber);

  let generated;
  try {
    generated = await generateContest({ type, title, slug, startTime });
  } catch (err) {
    if (isSlugConflict(err)) return "exists";

    if (err instanceof EmptyProblemPoolError) {
      await reportContestIssue({
        kind: "EMPTY_PROBLEM_POOL",
        severity: "CRITICAL",
        scope: type,
        message: `No eligible problems were available, so the ${type} contest for ${startTime.toISOString()} was not created.`,
        details: { type, startTime: startTime.toISOString() },
      });
    } else {
      await reportContestIssue({
        kind: "GENERATION_FAILED",
        severity: "CRITICAL",
        scope: type,
        message: `Creating the ${type} contest failed: ${(err as Error).message}`,
        details: { type, startTime: startTime.toISOString() },
      });
    }
    return "skipped";
  }

  const { contest, plannedProblemCount, pickedProblemCount } = generated;

  await Promise.all([resolveContestIssue("EMPTY_PROBLEM_POOL", undefined, type), resolveContestIssue("GENERATION_FAILED", undefined, type)]);

  if (pickedProblemCount < plannedProblemCount) {
    await reportContestIssue({
      kind: "SHORT_PROBLEM_POOL",
      severity: "WARNING",
      contestId: contest.id,
      message: `"${contest.title}" was created with ${pickedProblemCount} of ${plannedProblemCount} planned problems — the eligible pool was too small.`,
      details: { type, planned: plannedProblemCount, picked: pickedProblemCount },
      handled: true,
    });
  }

  // The contest already exists at this point, and the reconciler drives
  // every transition from the database regardless — so a scheduling hiccup
  // is logged, not fatal.
  await scheduleContestLifecycle({ contestId: contest.id, startTime: contest.startTime, endTime: contest.endTime }).catch((err) =>
    logger.error(`[contestSchedulerService] Failed to schedule lifecycle jobs for contest ${contest.id}: ${(err as Error).message}`),
  );
  await scheduleContestReminder(contest.id, contest.startTime).catch((err) =>
    logger.error(`[contestSchedulerService] Failed to schedule reminder for contest ${contest.id}: ${(err as Error).message}`),
  );

  logger.info(`[contestSchedulerService] Auto-generated "${title}" (${type}), starting ${startTime.toISOString()}.`);
  return "created";
}
