import { getIO } from "../configs/socketConfig.js";
import logger from "../configs/loggerConfig.js";
import { contestRoom, contestUserRoom } from "../utils/contestRooms.js";

// ─── contestRealtimeService ──────────────────────────────────────────────
//
// Every contest socket emit goes through here, so the event names and
// payload shapes are defined in exactly one place — the client's
// useWorkspaceLiveRank.ts mirrors this file.
//
//   contest:rank:update  → one participant's private room: their own row.
//   contest:top:update   → the contest room: only the top of the board.
//   contest:ended        → the contest room, the moment the contest ends.
//   contest:settled      → the contest room, once ratings are final.
//
// A broadcast miss (socket.io not initialised, e.g. in a one-off script)
// never throws: the data is already safely in the database.

export interface LiveRankRow {
  userId: number;
  rank: number;
  solvedCount: number;
  penaltyMins: number;
  totalPoints: number;
}

function emitSafely(room: string, event: string, payload: unknown): void {
  try {
    getIO().to(room).emit(event, payload);
  } catch (err) {
    logger.error(`[contestRealtimeService] Failed to emit ${event} to ${room}: ${(err as Error).message}`);
  }
}

export function emitUserRank(contestId: number, row: LiveRankRow): void {
  emitSafely(contestUserRoom(contestId, row.userId), "contest:rank:update", {
    contestId,
    rank: row.rank,
    solvedCount: row.solvedCount,
    penaltyMins: row.penaltyMins,
    totalPoints: row.totalPoints,
  });
}

export function emitTopStandings(contestId: number, top: LiveRankRow[]): void {
  emitSafely(contestRoom(contestId), "contest:top:update", { contestId, top });
}

export function emitContestEnded(contestId: number): void {
  emitSafely(contestRoom(contestId), "contest:ended", { contestId });
}

export function emitContestSettled(contestId: number): void {
  emitSafely(contestRoom(contestId), "contest:settled", { contestId });
}
