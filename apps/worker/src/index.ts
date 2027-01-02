import { existsSync } from "node:fs";
import { PgBoss } from "pg-boss";

/**
 * Worker Rusydani Diamond (pg-boss) — 05 §1, 10 §1.3, Batch 05.
 * Dijalankan langsung via `node src/index.ts` (Node 24 strip types: tanpa enum/namespace).
 * Menjadwalkan:
 * - `expire-order` setiap 1 menit (order kedaluwarsa → EXPIRED)
 * - `reconcile-payment` setiap 5 menit (order > 2 menit → `getStatus`)
 */

export type WorkerJobName =
  | "fulfill"
  | "fulfill-retry"
  | "check-fulfillment"
  | "sync-prices"
  | "expire-points"
  | "notify"
  | "reconcile-payment"
  | "expire-order"
  | "release-promo";

export type WorkerJob = {
  name: WorkerJobName;
  payload: Record<string, unknown>;
  idempotencyKey: string;
};

export function describeWorker(): string {
  return "rd-worker: pg-boss active (expire-order, reconcile-payment, dispatch-outbox, sync-prices, expire-points, payment-reminder, seal-data, recover-orders, verify-data, clean-history)";
}

async function runInternalJob(
  job:
    | "expire-order"
    | "reconcile-payment"
    | "dispatch-outbox"
    | "sync-prices"
    | "expire-points"
    | "payment-reminder"
    | "seal-data"
    | "verify-data"
    | "recover-orders"
    | "clean-history",
): Promise<void> {
  const baseUrl = process.env.APP_URL || "http://127.0.0.1:3000";
  const authSecret =
    process.env.BETTER_AUTH_SECRET || "rd-dev-only-better-auth-secret-not-for-production";
  const secret = process.env.WORKER_SECRET || `worker:${authSecret}`;
  const res = await fetch(`${baseUrl}/api/internal/jobs`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-worker-secret": secret,
    },
    body: JSON.stringify({ job }),
    signal: AbortSignal.timeout(job === "verify-data" ? 300_000 : 20_000),
  });
  if (!res.ok) {
    throw new Error(`internal job ${job} failed: ${res.status}`);
  }
  // Kepala rantai dicatat di log server: bukti di luar database bila segelnya ikut dibuang.
  if (job === "verify-data") console.log("integrity", JSON.stringify(await res.json()));
}

async function main(): Promise<void> {
  if (existsSync(".env")) process.loadEnvFile(".env");
  else if (existsSync("../../.env")) process.loadEnvFile("../../.env");

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.log(describeWorker());
    return;
  }

  const boss = new PgBoss({ connectionString, max: 1 });
  boss.on("error", (err) => console.error("pg-boss error:", err));

  await boss.start();
  await boss.createQueue("expire-order");
  await boss.createQueue("reconcile-payment");
  await boss.createQueue("dispatch-outbox");
  await boss.createQueue("sync-prices");
  await boss.createQueue("expire-points");
  await boss.createQueue("payment-reminder");

  await boss.schedule("expire-order", "* * * * *", {}, { tz: "Asia/Jakarta" });
  await boss.schedule("reconcile-payment", "*/5 * * * *", {}, { tz: "Asia/Jakarta" });
  await boss.schedule("dispatch-outbox", "* * * * *", {}, { tz: "Asia/Jakarta" });
  await boss.schedule("sync-prices", "*/30 * * * *", {}, { tz: "Asia/Jakarta" });
  await boss.schedule("expire-points", "0 2 * * *", {}, { tz: "Asia/Jakarta" });
  await boss.schedule("payment-reminder", "*/5 * * * *", {}, { tz: "Asia/Jakarta" });

  // Jejak audit, pesanan macet, dan kebersihan riwayat (D-075..D-077).
  for (const [name, cron] of [
    ["seal-data", "* * * * *"],
    ["recover-orders", "*/5 * * * *"],
    ["verify-data", "0 3 * * *"],
    ["clean-history", "30 3 * * *"],
  ] as const) {
    await boss.createQueue(name);
    await boss.schedule(name, cron, {}, { tz: "Asia/Jakarta" });
    await boss.work(name, async () => {
      await runInternalJob(name);
    });
  }

  await boss.work("expire-order", async () => {
    await runInternalJob("expire-order");
  });
  await boss.work("reconcile-payment", async () => {
    await runInternalJob("reconcile-payment");
  });
  await boss.work("dispatch-outbox", async () => {
    await runInternalJob("dispatch-outbox");
  });
  await boss.work("sync-prices", async () => {
    await runInternalJob("sync-prices");
  });
  await boss.work("expire-points", async () => {
    await runInternalJob("expire-points");
  });
  await boss.work("payment-reminder", async () => {
    await runInternalJob("payment-reminder");
  });

  console.log(describeWorker());

  const stop = async () => {
    await boss.stop();
    process.exit(0);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
