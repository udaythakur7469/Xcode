// ─── contestRooms ────────────────────────────────────────────────────────
//
// Socket.io room names for the contest system. Kept in their own
// dependency-free module so both socketConfig.ts (which joins sockets to
// rooms) and contestRealtimeService.ts (which emits into them) can import
// the names without importing each other.

/** Everyone watching a contest — receives the top-of-board and lifecycle events. */
export const contestRoom = (contestId: number): string => `contest:${contestId}`;

/** One participant's private room — receives only their own rank updates. */
export const contestUserRoom = (contestId: number, userId: number): string =>
  `contest:${contestId}:user:${userId}`;
