import express from "express";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { optionalAuthMiddleware } from "../middlewares/optionalAuthMiddleware.js";
import {
  contestBrowseLimiter,
  contestEmailLimiter,
  contestRegisterLimiter,
  contestWorkspaceLimiter,
} from "../middlewares/rateLimiter.js";
import {
  listContests,
  getContestBySlug,
  registerForContest,
  getContestWorkspace,
  getContestLeaderboard,
  getContestProfile,
  getContestJourney,
  getAchievementCatalog,
} from "../controllers/contestController.js";
import { getContestHealth } from "../controllers/contestHealthController.js";
import { unsubscribeFromContestEmails } from "../controllers/contestEmailController.js";

const router = express.Router();

// Public browsing — optionalAuthMiddleware populates req.user when a
// session cookie is present but never blocks the request when it isn't,
// so logged-out visitors can still browse contests, view leaderboards,
// and look at profiles.
router.get("/", contestBrowseLimiter, optionalAuthMiddleware, listContests);
router.get("/leaderboard/:id", contestBrowseLimiter, optionalAuthMiddleware, getContestLeaderboard);
router.get("/achievements/catalog", contestBrowseLimiter, optionalAuthMiddleware, getAchievementCatalog);
router.get("/profile/:userId", contestBrowseLimiter, optionalAuthMiddleware, getContestProfile);
router.get("/journey/:userId", contestBrowseLimiter, optionalAuthMiddleware, getContestJourney);

// Operations — read-only health snapshot (503 when something is overdue)
// and the one-click unsubscribe link from contest emails. Neither needs a
// login, and both must stay above "/:slug" below.
router.get("/health", contestBrowseLimiter, getContestHealth);
router.get("/email/unsubscribe", contestEmailLimiter, unsubscribeFromContestEmails);

// Kept last — a literal path above (e.g. "/leaderboard/:id") would
// otherwise never be reached, since Express would match "leaderboard"
// itself as this route's :slug param first.
router.get("/:slug", contestBrowseLimiter, optionalAuthMiddleware, getContestBySlug);

// Requires auth.
router.post("/:id/register", contestRegisterLimiter, authMiddleware, registerForContest);
router.get("/:id/workspace", contestWorkspaceLimiter, authMiddleware, getContestWorkspace);

export default router;
