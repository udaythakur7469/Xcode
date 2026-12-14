import express, { Application, NextFunction, Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";
import morgan from "morgan";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import routes from "./routes/mergedRoutes.js";
import "./workers/statsWorker.js";
import "./workers/executionWorker.js";
import "./workers/contestSchedulerWorker.js";
import "./workers/contestLifecycleWorker.js";
import "./workers/contestReconcilerWorker.js";
import "./workers/contestRankWorker.js";
import "./workers/contestEmailWorker.js";
import "./workers/contestDigestWorker.js";
import { startContestSchedulerRepeatable } from "./queues/contestSchedulerQueue.js";
import { startContestReconcilerRepeatable } from "./queues/contestReconcilerQueue.js";
import { startContestDigestRepeatable } from "./queues/contestDigestQueue.js";
import { ensureAchievementCatalogSeeded } from "./services/achievementService.js";

interface CustomError extends Error {
  status?: number;
  message: string;
}

dotenv.config();

const app: Application = express();
app.set("etag", false);

//initializing morgan
if (process.env.NODE_ENV !== "production") {
  app.use(morgan("dev"));
}

app.use(helmet());

//gzip compression
app.use(compression());

//enable cookie parser
app.use(cookieParser());

app.use(express.json());

app.use(express.urlencoded({ extended: true }));

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);

app.use("/api", routes);

// Kicks off the contest scheduler's repeatable job once, at process
// startup. add() with a stable jobId + repeat option is idempotent, so
// this is safe to run on every boot/restart without creating duplicate
// schedules.
startContestSchedulerRepeatable().catch((err) => {
  console.error("Failed to start contest scheduler repeatable job:", err);
});

// Same idempotent, once-per-boot registration for the reconciler (the
// 30-second safety net under the delayed lifecycle jobs) and the daily
// digest (midnight IST). See contestReconcilerService.ts and
// contestDigestService.ts.
startContestReconcilerRepeatable().catch((err) => {
  console.error("Failed to start contest reconciler repeatable job:", err);
});
startContestDigestRepeatable().catch((err) => {
  console.error("Failed to start contest digest repeatable job:", err);
});

// Upserts the achievement catalog into the DB — idempotent, no manual
// seed step, no admin needed. See achievementService.ts.
ensureAchievementCatalogSeeded().catch((err) => {
  console.error("Failed to seed achievement catalog:", err);
});

// Error handling middleware
app.use((err: CustomError, req: Request, res: Response, next: NextFunction) => {
  res.status(err.status || 500).json({
    error: {
      status: err.status || 500,
      message: err.message || "Internal Server Error",
    },
  });
});

export default app;
