import { createHmac, timingSafeEqual } from "crypto";
import { ContestEmailKind, Prisma } from "@prisma/client";
import prisma from "../configs/db.js";
import logger from "../configs/loggerConfig.js";
import {
  isContestUserEmailEnabled,
  CONTEST_ENVELOPES,
  REMINDER_LEAD_MS,
} from "../configs/contestConfig.js";
import { sendEmail } from "./emailService.js";
import { contestEmailQueue, sendJobId } from "../queues/contestEmailQueue.js";
import { contestReminderEmail } from "../emails/contestReminderEmail.js";
import { contestRegistrationEmail } from "../emails/contestRegistrationEmail.js";
import { contestResultEmail } from "../emails/contestResultEmail.js";
import { getTitleForRating } from "../utils/titles.js";

// ─── contestEmailService ─────────────────────────────────────────────────
//
// Registration, reminder and result emails for contest participants. Three guarantees:
//
//   - Never twice. A (contest, user, kind) row in ContestEmailLog is
//     claimed before sending and stamped after, so retries and re-run
//     fan-outs skip anyone already emailed.
//   - Never against someone's wishes. Every email carries a signed
//     one-click unsubscribe link; opted-out users are skipped.
//   - Never in anyone's way. This all runs in the contest-email queue's
//     own worker, so a slow or failing mail provider can't touch a request
//     or a contest job.
//
// The whole feature sits behind CONTEST_USER_EMAILS_ENABLED (on unless set
// to "false") — see configs/contestConfig.ts.

// ── Unsubscribe links ─────────────────────────────────────────────────────
// An HMAC over the user id, keyed with a value derived from the access-token
// secret. Deliberately NOT a JWT: a JWT signed with the access-token secret
// would be accepted as a login cookie by verifyAccessToken.

const signingKey = (): string => {
  const secret = process.env.ACCESS_TOKEN_SECRET;
  if (!secret) throw new Error("ACCESS_TOKEN_SECRET environment variable is not set");
  return `${secret}:contest-email-unsubscribe`;
};

export const createUnsubscribeToken = (userId: number): string =>
  createHmac("sha256", signingKey()).update(String(userId)).digest("hex");

export function verifyUnsubscribeToken(userId: number, token: string): boolean {
  const expected = Buffer.from(createUnsubscribeToken(userId));
  const received = Buffer.from(token);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export const buildUnsubscribeUrl = (userId: number): string =>
  `${process.env.BACKEND_URL}/api/contest/email/unsubscribe?u=${userId}&t=${createUnsubscribeToken(userId)}`;

export async function optOutOfContestEmails(userId: number): Promise<void> {
  await prisma.contestEmailOptOut.upsert({ where: { userId }, create: { userId }, update: {} });
}

// ── Fan-out ───────────────────────────────────────────────────────────────

/** Users with at least one submission in this contest — the only ones a result email is for. */
async function activeParticipantIds(contestId: number): Promise<number[]> {
  const rows = await prisma.contestSubmission.groupBy({ by: ["userId"], where: { contestId } });
  return rows.map((r) => r.userId);
}

/**
 * Queues one send job per eligible recipient. Returns how many it queued.
 * Reminders go to everyone registered; results only to people who actually
 * competed.
 */
export async function fanOutContestEmails(contestId: number, kind: ContestEmailKind): Promise<number> {
  if (!isContestUserEmailEnabled()) {
    logger.info(`[contestEmailService] User emails disabled — skipping ${kind} fan-out for contest ${contestId}.`);
    return 0;
  }

  const contest = await prisma.contest.findUnique({ where: { id: contestId }, select: { startTime: true } });
  if (!contest) return 0;
  // A reminder for a contest that already started would just be noise.
  if (kind === "REMINDER" && contest.startTime <= new Date()) return 0;

  const registered = await prisma.contestParticipant.findMany({ where: { contestId }, select: { userId: true } });
  let recipientIds = registered.map((r) => r.userId);

  if (kind === "RESULT") {
    const active = new Set(await activeParticipantIds(contestId));
    recipientIds = recipientIds.filter((id) => active.has(id));
  }
  if (recipientIds.length === 0) return 0;

  const [optedOut, alreadySent] = await Promise.all([
    prisma.contestEmailOptOut.findMany({ where: { userId: { in: recipientIds } }, select: { userId: true } }),
    prisma.contestEmailLog.findMany({
      where: { contestId, kind, sentAt: { not: null }, userId: { in: recipientIds } },
      select: { userId: true },
    }),
  ]);
  const skip = new Set([...optedOut, ...alreadySent].map((r) => r.userId));
  const targets = recipientIds.filter((id) => !skip.has(id));

  await contestEmailQueue.addBulk(
    targets.map((userId) => ({
      name: "send",
      data: { type: "send" as const, contestId, userId, kind },
      opts: { jobId: sendJobId(contestId, userId, kind) },
    })),
  );

  logger.info(`[contestEmailService] Queued ${targets.length} ${kind} email(s) for contest ${contestId}.`);
  return targets.length;
}

// ── Single send ───────────────────────────────────────────────────────────

export type SendOutcome = "sent" | "skipped";

/** Claims the (contest, user, kind) log row. Returns false if that email was already sent. */
async function claimEmail(contestId: number, userId: number, kind: ContestEmailKind): Promise<boolean> {
  try {
    await prisma.contestEmailLog.create({ data: { contestId, userId, kind } });
    return true;
  } catch (err) {
    if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== "P2002") throw err;
    const existing = await prisma.contestEmailLog.findUnique({
      where: { contestId_userId_kind: { contestId, userId, kind } },
      select: { sentAt: true },
    });
    return existing?.sentAt === null;
  }
}

export async function sendContestEmailToUser(params: {
  contestId: number;
  userId: number;
  kind: ContestEmailKind;
}): Promise<SendOutcome> {
  const { contestId, userId, kind } = params;
  if (!isContestUserEmailEnabled()) return "skipped";

  const optedOut = await prisma.contestEmailOptOut.findUnique({ where: { userId } });
  if (optedOut) return "skipped";

  if (!(await claimEmail(contestId, userId, kind))) return "skipped";

  const [user, contest] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { email: true, name: true } }),
    prisma.contest.findUnique({
      where: { id: contestId },
      include: { _count: { select: { problems: true, participants: true } } },
    }),
  ]);
  if (!user?.email || !contest) return "skipped";

  const frontend = process.env.FRONTEND_URL;
  const unsubscribeUrl = buildUnsubscribeUrl(userId);

  let subject: string;
  let html: string;

  if (kind === "REMINDER") {
    subject = `${contest.title} starts in 30 minutes`;
    html = contestReminderEmail({
      name: user.name,
      contestTitle: contest.title,
      contestType: contest.type,
      startTime: contest.startTime,
      durationMins: CONTEST_ENVELOPES[contest.type].durationMins,
      problemCount: contest._count.problems,
      rated: contest.rated,
      contestUrl: `${frontend}/contests/${contest.slug}`,
      unsubscribeUrl,
    });
  } else if (kind === "REGISTRATION") {
    const now = new Date();
    // Registered, but the contest is already over — nothing useful to say.
    if (contest.endTime <= now) return "skipped";
    const live = contest.startTime <= now;

    subject = live
      ? `${contest.title} is live — you're registered`
      : `You're in: ${contest.title}`;
    html = contestRegistrationEmail({
      name: user.name,
      contestTitle: contest.title,
      contestType: contest.type,
      startTime: contest.startTime,
      durationMins: CONTEST_ENVELOPES[contest.type].durationMins,
      problemCount: contest._count.problems,
      rated: contest.rated,
      live,
      reminderComing:
        !live && contest.startTime.getTime() - now.getTime() > REMINDER_LEAD_MS,
      contestUrl: `${frontend}/contests/${contest.slug}`,
      unsubscribeUrl,
    });
  } else {
    const [participant, activeCount] = await Promise.all([
      prisma.contestParticipant.findUnique({
        where: { contestId_userId: { contestId, userId } },
      }),
      activeParticipantIds(contestId).then((ids) => ids.length),
    ]);
    if (!participant) return "skipped";

    subject = `Your results: ${contest.title}`;
    html = contestResultEmail({
      name: user.name,
      contestTitle: contest.title,
      rank: participant.rank,
      fieldSize: activeCount,
      solvedCount: participant.solvedCount,
      totalProblems: contest._count.problems,
      penaltyMins: participant.penaltyMins,
      totalPoints: participant.totalPoints,
      rated: contest.rated && participant.ratingAfter !== null,
      ratingBefore: participant.ratingBefore,
      ratingAfter: participant.ratingAfter,
      ratingDelta: participant.ratingDelta,
      titleName:
        participant.ratingAfter !== null
          ? getTitleForRating(participant.ratingAfter).name
          : null,
      previousTitleName:
        participant.ratingBefore !== null
          ? getTitleForRating(participant.ratingBefore).name
          : null,
      leaderboardUrl: `${frontend}/contests/${contest.slug}/leaderboard`,
      unsubscribeUrl,
    });
  }

  await sendEmail(user.email, subject, html);
  await prisma.contestEmailLog.update({
    where: { contestId_userId_kind: { contestId, userId, kind } },
    data: { sentAt: new Date() },
  });
  return "sent";
}
