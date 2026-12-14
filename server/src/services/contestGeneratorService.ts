import { ContestType, Prisma } from "@prisma/client";
import prisma from "../configs/db.js";
import {
  CONTEST_ENVELOPES,
  POINTS_BY_DIFFICULTY,
  PROBLEM_LABELS,
} from "../configs/contestConfig.js";
import { pickContestProblems } from "./contestProblemPicker.js";

// ─── contestGeneratorService ─────────────────────────────────────────────
//
// Fully automated — no admin in this system, no manual curation step.
// contestSchedulerWorker.ts calls generateContest() on a fixed cadence per
// type; this is the part that actually decides which problems go in and
// creates the rows. See CONTEST_SYSTEM_EXPLAINED.md §4.
//
// The contest row and its problems are written in ONE transaction, so a
// crash can never leave a contest that exists but has no (or only some)
// problems. Problems are NOT hidden here — they only leave the public bank
// while the contest is actually running (see contestLifecycleService.ts).

export interface GenerateContestParams {
  type: ContestType;
  title: string;
  slug: string;
  startTime: Date;
}

export interface GenerateContestResult {
  contest: { id: number; slug: string; title: string; startTime: Date; endTime: Date };
  plannedProblemCount: number;
  pickedProblemCount: number;
}

/** Thrown when there is nothing at all to build a contest from. */
export class EmptyProblemPoolError extends Error {
  constructor(type: ContestType) {
    super(`No eligible problems available to build a ${type} contest.`);
    this.name = "EmptyProblemPoolError";
  }
}

export async function generateContest(params: GenerateContestParams): Promise<GenerateContestResult> {
  const envelope = CONTEST_ENVELOPES[params.type];
  const endTime = new Date(params.startTime.getTime() + envelope.durationMins * 60000);
  const plannedProblemCount = envelope.easy + envelope.medium + envelope.hard;

  const problems = await pickContestProblems(envelope);
  if (problems.length === 0) {
    throw new EmptyProblemPoolError(params.type);
  }

  const contest = await prisma.$transaction(async (tx) => {
    const created = await tx.contest.create({
      data: {
        title: params.title,
        slug: params.slug,
        type: params.type,
        startTime: params.startTime,
        endTime,
        rated: true,
        ratingWeight: envelope.ratingWeight,
        status: "SCHEDULED",
      },
    });

    await tx.contestProblem.createMany({
      data: problems.map((p, i) => ({
        contestId: created.id,
        problemId: p.id,
        label: PROBLEM_LABELS[i],
        points: POINTS_BY_DIFFICULTY[p.difficulty],
      })),
    });

    return created;
  });

  return {
    contest: {
      id: contest.id,
      slug: contest.slug,
      title: contest.title,
      startTime: contest.startTime,
      endTime: contest.endTime,
    },
    plannedProblemCount,
    pickedProblemCount: problems.length,
  };
}

/** True for the unique-slug violation raised when two schedulers race to create the same occurrence. */
export const isSlugConflict = (err: unknown): boolean =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
