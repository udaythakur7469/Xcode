import prisma from "../configs/db.js";
import redis from "../configs/redisConfig.js";
import logger from "../configs/loggerConfig.js";
import { CHAT_GUARD_CACHE_SECONDS } from "../configs/contestConfig.js";

// ─── contestChatGuard ────────────────────────────────────────────────────
//
// While a user is registered for a rated contest that is currently running,
// AI chat is off for them — the client already hides the chat panel, and
// this is the server-side enforcement that makes that real, since an API
// call doesn't care what the UI shows. "Rated LIVE" is judged by time as
// well as status, so a late end job can't extend the lock.
//
// The check runs on every chat request, so the answer is cached per user
// for a short time; registering for a contest clears the cache so the
// lock takes effect immediately. If the check itself fails (Redis or the
// database down) the guard fails OPEN — chat staying available is better
// than chat breaking for everyone because the guard did.

const cacheKey = (userId: number): string => `contest:chat-lock:${userId}`;

export interface ChatLockStatus {
  locked: boolean;
  contestId?: number;
}

export async function getChatLockStatus(userId: number): Promise<ChatLockStatus> {
  try {
    const cached = await redis.get(cacheKey(userId));
    if (cached !== null) {
      return cached === "0" ? { locked: false } : { locked: true, contestId: Number(cached) };
    }

    const participation = await prisma.contestParticipant.findFirst({
      where: { userId, contest: { status: "LIVE", rated: true, endTime: { gt: new Date() } } },
      select: { contestId: true },
    });

    await redis.set(cacheKey(userId), participation ? String(participation.contestId) : "0", "EX", CHAT_GUARD_CACHE_SECONDS);
    return participation ? { locked: true, contestId: participation.contestId } : { locked: false };
  } catch (err) {
    logger.error(`[contestChatGuard] Lock check failed, allowing chat: ${(err as Error).message}`);
    return { locked: false };
  }
}

/** Called when a user registers, so a freshly-registered participant is locked out straight away. */
export async function clearChatLockCache(userId: number): Promise<void> {
  await redis.del(cacheKey(userId)).catch((err) =>
    logger.error(`[contestChatGuard] Failed to clear lock cache for user ${userId}: ${(err as Error).message}`),
  );
}
