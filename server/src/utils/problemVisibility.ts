import { Prisma } from "@prisma/client";

// ─── problemVisibility ───────────────────────────────────────────────────
//
// While a contest is running, its problems are flipped to CONTEST_ONLY and
// must disappear from every public path — list, search, detail, discussion,
// AI. Every public problem read spreads PUBLIC_PROBLEM into its `where`.
// `npm run check:visibility` (scripts/checkProblemVisibility.ts) fails if a
// controller or service reads problems without it, so a future endpoint
// can't quietly reintroduce the leak.

export const PUBLIC_PROBLEM = { visibility: "PUBLIC" } as const satisfies Prisma.ProblemWhereInput;
