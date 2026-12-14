import prisma from "../configs/db.js";
import logger from "../configs/loggerConfig.js";
import {
  LIFECYCLE_LATE_THRESHOLD_MS,
  SETTLEMENT_GRACE_MS,
  SETTLEMENT_RECONCILE_WINDOW_MS,
  SETTLEMENT_STUCK_AFTER_MS,
} from "../configs/contestConfig.js";
import { ensureLifecycleJob, lifecycleStageTimes } from "../queues/contestLifecycleQueue.js";
import { scheduleContestReminder } from "../queues/contestEmailQueue.js";
import { captureMidpoint, endContest, freezeContest, startContest } from "./contestLifecycleService.js";
import { reportContestIssue } from "./contestIssueService.js";

// ─── contestReconcilerService ────────────────────────────────────────────
//
// The safety net under the delayed lifecycle jobs. Every 30 seconds it
// compares the database's timestamps against the clock and drives any
// transition that is due but hasn't happened — start, midpoint, freeze,
// end, and settlement. Every transition it calls is a compare-and-set
// (see contestLifecycleService.ts), so it can run alongside the delayed
// jobs, or on top of a half-finished one, without ever doing anything
// twice. The delayed jobs stay the precise trigger; if Redis loses or
// fails one, the worst case is a contest that is ~30 seconds late.
//
// It only ever looks at contests that are SCHEDULED, LIVE, or recently
// ENDED-and-unsettled — a tiny indexed set — never at history.

export interface ReconcileSummary {
  started: number;
  midpoints: number;
  froze: number;
  ended: number;
  settlementsQueued: number;
  remindersQueued: number;
}

const lateMessage = (what: string, lateMs: number): string =>
  `${what} was ${Math.round(lateMs / 1000)}s late — the reconciler stepped in.`;

export async function reconcileContests(now: Date = new Date()): Promise<ReconcileSummary> {
  const summary: ReconcileSummary = {
    started: 0,
    midpoints: 0,
    froze: 0,
    ended: 0,
    settlementsQueued: 0,
    remindersQueued: 0,
  };

  const open = await prisma.contest.findMany({
    where: { status: { in: ["SCHEDULED", "LIVE"] } },
    select: { id: true, status: true, startTime: true, endTime: true },
  });

  for (const contest of open) {
    const times = lifecycleStageTimes(contest);
    const nowMs = now.getTime();

    if (contest.status === "SCHEDULED") {
      if (nowMs >= times.end) {
        // The whole window passed without the contest ever starting.
        if (await endContest(contest.id)) {
          summary.ended++;
          await reportContestIssue({
            kind: "LIFECYCLE_LATE",
            severity: "WARNING",
            contestId: contest.id,
            message: "The contest never started — its entire window passed — so it was closed without ratings.",
            handled: true,
          });
        }
      } else if (nowMs >= times.start) {
        if (await startContest(contest.id)) {
          summary.started++;
          if (nowMs - times.start > LIFECYCLE_LATE_THRESHOLD_MS) {
            await reportContestIssue({
              kind: "LIFECYCLE_LATE",
              severity: "WARNING",
              contestId: contest.id,
              message: lateMessage("The contest start", nowMs - times.start),
              handled: true,
            });
          }
        }
      } else {
        const reminder = await scheduleContestReminder(contest.id, contest.startTime);
        if (reminder === "added") summary.remindersQueued++;
      }
      continue;
    }

    // LIVE
    if (nowMs >= times.end) {
      if (await endContest(contest.id)) {
        summary.ended++;
        if (nowMs - times.end > LIFECYCLE_LATE_THRESHOLD_MS) {
          await reportContestIssue({
            kind: "LIFECYCLE_LATE",
            severity: "WARNING",
            contestId: contest.id,
            message: lateMessage("The contest end", nowMs - times.end),
            handled: true,
          });
        }
      }
      continue;
    }
    if (nowMs >= times.freeze && (await freezeContest(contest.id))) summary.froze++;
    if (nowMs >= times.midpoint && (await captureMidpoint(contest.id))) summary.midpoints++;
  }

  // Ended contests whose settlement hasn't happened — bounded to a recent
  // window so historical contests can never be picked up.
  const unsettled = await prisma.contest.findMany({
    where: {
      status: "ENDED",
      settledAt: null,
      endTime: {
        gt: new Date(now.getTime() - SETTLEMENT_RECONCILE_WINDOW_MS),
        lte: new Date(now.getTime() - SETTLEMENT_GRACE_MS),
      },
    },
    select: { id: true, endTime: true },
  });

  for (const contest of unsettled) {
    if ((await ensureLifecycleJob(contest.id, "settle", now)) === "added") summary.settlementsQueued++;

    if (now.getTime() - contest.endTime.getTime() > SETTLEMENT_STUCK_AFTER_MS) {
      await reportContestIssue({
        kind: "SETTLEMENT_STUCK",
        severity: "CRITICAL",
        contestId: contest.id,
        message: "Settlement still hasn't completed — ratings and results are not final yet.",
        details: { endedAt: contest.endTime.toISOString() },
      });
    }
  }

  if (Object.values(summary).some((n) => n > 0)) {
    logger.info(`[contestReconcilerService] ${JSON.stringify(summary)}`);
  }
  return summary;
}
