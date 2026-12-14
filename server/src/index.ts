import dotenv from "dotenv";
dotenv.config();

import type { Server } from "http";

const { default: http } = await import("http");
const { default: app } = await import("./app.js");
const { default: logger } = await import("./configs/loggerConfig.js");
const { initSocket } = await import("./configs/socketConfig.js");
const { registerGracefulShutdown } =
  await import("./utils/gracefulShutdown.js");

const PORT = process.env.PORT || 8000;

const httpServer = http.createServer(app);

const io = initSocket(httpServer);

let server: Server;

server = httpServer.listen(PORT, () => {
  logger.info(`server listening at port ${PORT}`);
});

//handle server errors
const exitHandler = () => {
  if (server) {
    logger.info("Server closed.");
    process.exit(1);
  } else {
    process.exit(1);
  }
};

const unexpectedErrorHandler = (error) => {
  logger.error(error);
  exitHandler();
};
process.on("uncaughtException", unexpectedErrorHandler);
process.on("unhandledRejection", unexpectedErrorHandler);

//SIGTERM — stop taking requests, let every worker finish the job it is
// running, then exit. See utils/gracefulShutdown.ts.
const [
  { default: statsWorker },
  { default: executionWorker },
  { default: contestSchedulerWorker },
  { default: contestLifecycleWorker },
  { default: contestReconcilerWorker },
  { default: contestRankWorker },
  { default: contestEmailWorker },
  { default: contestDigestWorker },
] = await Promise.all([
  import("./workers/statsWorker.js"),
  import("./workers/executionWorker.js"),
  import("./workers/contestSchedulerWorker.js"),
  import("./workers/contestLifecycleWorker.js"),
  import("./workers/contestReconcilerWorker.js"),
  import("./workers/contestRankWorker.js"),
  import("./workers/contestEmailWorker.js"),
  import("./workers/contestDigestWorker.js"),
]);

registerGracefulShutdown({
  httpServer,
  io,
  workers: [
    statsWorker,
    executionWorker,
    contestSchedulerWorker,
    contestLifecycleWorker,
    contestReconcilerWorker,
    contestRankWorker,
    contestEmailWorker,
    contestDigestWorker,
  ],
});
