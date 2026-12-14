import { getChatLockStatus } from "../services/contestChatGuard.js";

// ─── contestChatGuard (middleware) ───────────────────────────────────────
//
// Put in front of the AI chat routes. Guests (no user) and anyone not in a
// running rated contest pass straight through; a locked participant gets a
// 403 with a code the client can turn into a friendly message.

export const contestChatGuard = async (req, res, next) => {
  const userId = req.user?.id ?? req.user?.userId;
  if (!userId) return next();

  const status = await getChatLockStatus(userId);
  if (!status.locked) return next();

  // `message` as well as `error`: the chat client surfaces `message`, so
  // the user sees exactly why chat is unavailable.
  const message = "AI chat is disabled while you are competing in a rated contest.";
  return res.status(403).json({
    error: message,
    message,
    code: "CONTEST_ACTIVE",
    contestId: status.contestId,
  });
};
