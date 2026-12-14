import { getContestHealthSnapshot } from "../services/contestHealthService.js";
import logger from "../configs/loggerConfig.js";

// ─── contestHealthController ─────────────────────────────────────────────
//
// GET /api/contest/health — public and read-only. Returns 200 when the
// contest system is keeping up, 503 when something is overdue or a critical
// issue is open, so an uptime monitor can alert on it without parsing the
// body. Same convention as /api/health/redis.

export const getContestHealth = async (_req, res) => {
  try {
    const snapshot = await getContestHealthSnapshot();
    res.status(snapshot.status === "ok" ? 200 : 503).json(snapshot);
  } catch (err) {
    logger.error(`[contestHealthController] Health check failed: ${(err as Error).message}`);
    res.status(503).json({ status: "degraded", error: "Health check failed" });
  }
};
