import { Server as HttpServer } from "http";
import { Server as SocketServer, Socket } from "socket.io";
import cookie from "cookie";
import {
  verifyAccessToken,
  verifyRefreshToken,
} from "../utils/tokenAndCookie.js";
import logger from "./loggerConfig.js";
import prisma from "./db.js";
import { MAX_CONTEST_ROOMS_PER_SOCKET } from "./contestConfig.js";
import { contestRoom, contestUserRoom } from "../utils/contestRooms.js";

// ── Singleton socket server instance ──────────────────────────────────────
// Exported so controllers can emit events without importing the full server.
let io: SocketServer;

export const getIO = (): SocketServer => {
  if (!io) throw new Error("Socket.io has not been initialized yet");
  return io;
};

// ── Auth middleware for socket handshake ──────────────────────────────────
// Mirrors the logic in authMiddleware.ts — reads cookies from the handshake
// headers and verifies the access token (or falls back to refresh token).
// Unauthenticated connections are still allowed but socket.data.userId = null,
// so they can receive broadcast events but cannot emit reactions.
const socketAuthMiddleware = (socket: Socket, next: (err?: Error) => void) => {
  try {
    const rawCookies = socket.handshake.headers.cookie || "";
    const parsedCookies = cookie.parse(rawCookies);

    const accessToken = parsedCookies.accessToken;
    const refreshToken = parsedCookies.refreshToken;

    if (accessToken) {
      const payload = verifyAccessToken(accessToken);
      if (payload) {
        socket.data.userId = payload.userId;
        return next();
      }
    }

    if (refreshToken) {
      const payload = verifyRefreshToken(refreshToken);
      if (payload) {
        socket.data.userId = payload.userId;
        return next();
      }
    }

    // Allow unauthenticated — they can still receive live count updates
    socket.data.userId = null;
    return next();
  } catch (err) {
    logger.warn("Socket auth error — allowing as unauthenticated");
    socket.data.userId = null;
    return next();
  }
};

// ── Contest id validation ──────────────────────────────────────────────────
// Room names are built from client-supplied input, so anything that isn't a
// positive integer is dropped before it can become a room.
const parseContestId = (raw: unknown): number | null => {
  const id =
    typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : NaN;
  return Number.isInteger(id) && id > 0 ? id : null;
};

// ── Room event handlers ────────────────────────────────────────────────────
const registerRoomHandlers = (socket: Socket) => {
  // ── Problem room ──────────────────────────────────────────────────────
  // Client emits this when the problem detail page mounts.
  socket.on("problem:join", (problemId: string | number) => {
    const room = `problem:${problemId}`;
    socket.join(room);
    logger.info(`Socket ${socket.id} joined room ${room}`);
  });

  // Client emits this on unmount / navigation away.
  socket.on("problem:leave", (problemId: string | number) => {
    const room = `problem:${problemId}`;
    socket.leave(room);
    logger.info(`Socket ${socket.id} left room ${room}`);
  });

  // ── Post room ─────────────────────────────────────────────────────────
  // Client emits this when the discussion / post list mounts.
  socket.on("post:join", (postId: string | number) => {
    const room = `post:${postId}`;
    socket.join(room);
    logger.info(`Socket ${socket.id} joined room ${room}`);
  });

  socket.on("post:leave", (postId: string | number) => {
    const room = `post:${postId}`;
    socket.leave(room);
    logger.info(`Socket ${socket.id} left room ${room}`);
  });

  // ── Contest rooms ─────────────────────────────────────────────────────
  // Client emits this from the leaderboard and workspace pages. Every join
  // validates the id and the contest, caps how many contest rooms one
  // socket can hold, and joins TWO rooms: the public contest room (top of
  // the board, lifecycle events) and — only for an authenticated socket —
  // the user's own private room, keyed on the server-verified user id
  // from the handshake, never on anything the client sends. See
  // contestRealtimeService.ts for what is emitted into them, and
  // CONTEST_SYSTEM_EXPLAINED.md §10 for why nothing is broadcast during
  // a freeze.
  socket.on("contest:join", async (rawContestId: string | number) => {
    const contestId = parseContestId(rawContestId);
    if (!contestId) return;

    const joined: Set<number> = socket.data.contestIds ?? new Set<number>();
    socket.data.contestIds = joined;
    if (joined.has(contestId)) return;
    if (joined.size >= MAX_CONTEST_ROOMS_PER_SOCKET) {
      logger.warn(
        `Socket ${socket.id} hit the contest room limit — ignoring join for contest ${contestId}`,
      );
      return;
    }

    // Reserve the slot before the async lookup so a burst of joins can't
    // slip past the cap while the first lookup is still in flight.
    joined.add(contestId);
    try {
      const contest = await prisma.contest.findUnique({
        where: { id: contestId },
        select: { id: true },
      });
      if (!contest) {
        joined.delete(contestId);
        return;
      }
      socket.join(contestRoom(contestId));
      if (socket.data.userId)
        socket.join(contestUserRoom(contestId, socket.data.userId));
      logger.info(`Socket ${socket.id} joined contest ${contestId}`);
    } catch (err) {
      joined.delete(contestId);
      logger.error(
        `Socket ${socket.id} failed to join contest ${contestId}: ${(err as Error).message}`,
      );
    }
  });

  socket.on("contest:leave", (rawContestId: string | number) => {
    const contestId = parseContestId(rawContestId);
    if (!contestId) return;

    socket.leave(contestRoom(contestId));
    if (socket.data.userId)
      socket.leave(contestUserRoom(contestId, socket.data.userId));
    (socket.data.contestIds as Set<number> | undefined)?.delete(contestId);
    logger.info(`Socket ${socket.id} left contest ${contestId}`);
  });

  socket.on("disconnect", () => {
    logger.info(`Socket ${socket.id} disconnected`);
  });
};

// ── Initialize Socket.io ───────────────────────────────────────────────────
export const initSocket = (httpServer: HttpServer): SocketServer => {
  io = new SocketServer(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL,
      credentials: true,
    },
    // Use websocket first, fall back to long-polling
    transports: ["websocket", "polling"],
  });

  io.use(socketAuthMiddleware);

  io.on("connection", (socket: Socket) => {
    logger.info(
      `Socket connected: ${socket.id} | userId: ${socket.data.userId ?? "guest"}`,
    );
    registerRoomHandlers(socket);
  });

  logger.info("Socket.io initialized");
  return io;
};
