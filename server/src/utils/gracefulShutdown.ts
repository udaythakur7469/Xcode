import type { Server as HttpServer } from "http";
import type { Server as SocketServer } from "socket.io";
import type { Worker } from "bullmq";
import logger from "../configs/loggerConfig.js";

// ─── gracefulShutdown ────────────────────────────────────────────────────
//
// What happens when the process is told to stop (a deploy replaces the
// container with SIGTERM). Instead of exiting on the spot — which killed
// whatever jobs were mid-flight and left them to be recovered as "stalled" —
// it:
//
//   1. stops accepting new HTTP connections,
//   2. closes every BullMQ worker, which lets the job each one is running
//      FINISH before the worker shuts down,
//   3. closes socket.io and exits cleanly.
//
// A hard timeout (kept shorter than docker's stop grace period — see
// docker-compose.yml) force-exits if a job hangs, so a stuck job can never
// block a deploy.

export interface GracefulShutdownOptions {
  httpServer: HttpServer;
  io: SocketServer;
  workers: Worker[];
  timeoutMs?: number;
}

export function registerGracefulShutdown({
  httpServer,
  io,
  workers,
  timeoutMs = 50_000,
}: GracefulShutdownOptions): void {
  let shuttingDown = false;

  process.on("SIGTERM", async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("SIGTERM received — shutting down gracefully.");

    const forceExit = setTimeout(() => {
      logger.error(`Graceful shutdown timed out after ${timeoutMs}ms — forcing exit.`);
      process.exit(1);
    }, timeoutMs);
    forceExit.unref();

    // Stop taking new requests; don't wait on keep-alive connections.
    httpServer.close();
    httpServer.closeIdleConnections?.();

    // Each close() waits for that worker's active job to finish.
    const results = await Promise.allSettled(workers.map((worker) => worker.close()));
    results.forEach((result) => {
      if (result.status === "rejected") {
        logger.error(`A worker failed to close cleanly: ${result.reason}`);
      }
    });

    await new Promise<void>((resolve) => io.close(() => resolve()));

    logger.info("Server closed.");
    process.exit(0);
  });
}
