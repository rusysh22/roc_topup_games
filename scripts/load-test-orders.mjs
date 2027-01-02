#!/usr/bin/env node
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { Client } from "pg";

/**
 * Uji beban pembuatan order (PRD §12 & 11_TEST_AND_ACCEPTANCE §1: >= 50 order/menit).
 * Pemakaian:
 *   node scripts/load-test-orders.mjs                    # 60 order (~300 req/menit) + cek idempotensi
 *   node scripts/load-test-orders.mjs --total=500 --rpm=55 --cleanup
 */
if (existsSync(".env")) process.loadEnvFile(".env");

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v = "true"] = a.replace(/^--/, "").split("=");
    return [k, v];
  }),
);

const BASE_URL = (args.url ?? process.env.LOAD_BASE_URL ?? "http://127.0.0.1:3000").replace(
  /\/+$/,
  "",
);
const TOTAL = Math.max(10, Number(args.total ?? 60));
const CONCURRENCY = Math.max(1, Math.min(10, Number(args.concurrency ?? 5)));
const TARGET_RPM = Math.max(50, Number(args.rpm ?? 55));
const CLEANUP = args.cleanup !== "false";

const runTag = `lt-${Date.now().toString(36)}`;
const createdInvoices = [];
const latencies = [];
let errors = 0;

async function placeOne(idx) {
  const ip = `10.220.${Math.floor(idx / 200) % 250}.${(idx % 200) + 1}`;
  const t0 = performance.now();
  const res = await fetch(`${BASE_URL}/api/orders`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "idempotency-key": `${runTag}-${idx}-${randomUUID().slice(0, 8)}`,
      "x-forwarded-for": ip,
    },
    body: JSON.stringify({
      game: "arena-legends",
      sku: "AL-DM-172",
      method: "QRIS",
      account: { userId: "12345678", zoneId: "2345" },
      whatsapp: `62857${String(10000000 + idx)}`,
      email: `${runTag}-${idx}@example.test`,
      locale: "id",
    }),
  });
  const ms = Math.round(performance.now() - t0);
  latencies.push(ms);
  if (res.status !== 201) {
    errors += 1;
    return null;
  }
  const data = await res.json();
  createdInvoices.push(data.invoice);
  return data;
}

async function testDuplicateBursts() {
  const burstKey = `${runTag}-burst-${randomUUID().slice(0, 8)}`;
  const ip = `10.221.${Math.floor(Date.now() % 200) + 1}.${Math.floor(Math.random() * 200) + 1}`;
  const body = JSON.stringify({
    game: "arena-legends",
    sku: "AL-DM-172",
    method: "QRIS",
    account: { userId: "12345678", zoneId: "2345" },
    whatsapp: "6285799998888",
    email: `${runTag}-burst@example.test`,
    locale: "id",
  });
  const responses = await Promise.all(
    Array.from({ length: 5 }, () =>
      fetch(`${BASE_URL}/api/orders`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": burstKey,
          "x-forwarded-for": ip,
        },
        body,
      }),
    ),
  );
  const statuses = responses.map((r) => r.status);
  const bodies = await Promise.all(responses.map((r) => r.json()));
  const uniqueInvoices = new Set(bodies.map((b) => b.invoice).filter(Boolean));
  if (uniqueInvoices.size !== 1) {
    throw new Error(`Burst idempotensi gagal: ${JSON.stringify(statuses)}`);
  }
  createdInvoices.push([...uniqueInvoices][0]);
  return statuses;
}

async function main() {
  console.log(
    `[load-test] Target=${BASE_URL} | orders=${TOTAL} | concurrency=${CONCURRENCY} | min_target=${TARGET_RPM}/min`,
  );
  const start = performance.now();

  let cursor = 0;
  async function worker() {
    while (cursor < TOTAL) {
      const idx = cursor++;
      await placeOne(idx);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const burstStatuses = await testDuplicateBursts();

  const elapsedSec = Math.max(0.1, (performance.now() - start) / 1000);
  const achievedRpm = Math.round((createdInvoices.length / elapsedSec) * 60);
  latencies.sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.5)] ?? 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;

  let duplicateCount = 0;
  let invalidStateCount = 0;

  const url = process.env.DATABASE_URL;
  if (url) {
    const schema = new URL(url).searchParams.get("schema") ?? "public";
    const client = new Client({ connectionString: url });
    await client.connect();
    try {
      const { rows } = await client.query(
        `SELECT invoice, COUNT(*)::int AS cnt, MIN(status) AS st FROM "${schema}"."Order" WHERE invoice = ANY($1) GROUP BY invoice`,
        [createdInvoices],
      );
      duplicateCount = rows.filter((r) => r.cnt > 1).length;
      invalidStateCount = rows.filter((r) => r.st !== "AWAITING_PAYMENT").length;

      if (CLEANUP && createdInvoices.length > 0) {
        await client.query(
          `DELETE FROM "${schema}"."OutboxJob" WHERE "idempotencyKey" IN (SELECT 'expire:' || id FROM "${schema}"."Order" WHERE invoice = ANY($1)) OR "idempotencyKey" IN (SELECT 'order:' || id || ':created' FROM "${schema}"."Order" WHERE invoice = ANY($1))`,
          [createdInvoices],
        );
        // Status dan jejaknya ditulis bersama, seperti state machine. Tanpa jejak, pemeriksaan
        // keutuhan data (D-076) akan melaporkannya sebagai perubahan di luar aplikasi.
        await client.query(
          `INSERT INTO "${schema}"."OrderEvent" (id, "orderId", type, "fromStatus", "toStatus", actor) SELECT gen_random_uuid()::text, id, 'ORDER_EXPIRED', status, 'CANCELLED', 'job:load-test' FROM "${schema}"."Order" WHERE invoice = ANY($1) AND status = 'AWAITING_PAYMENT'`,
          [createdInvoices],
        );
        await client.query(
          `UPDATE "${schema}"."Order" SET status = 'CANCELLED' WHERE invoice = ANY($1) AND status = 'AWAITING_PAYMENT'`,
          [createdInvoices],
        );
      }
    } finally {
      await client.end().catch(() => {});
    }
  }

  console.log(
    JSON.stringify(
      {
        created: createdInvoices.length - 1,
        expected: TOTAL,
        errors,
        duplicateInvoices: duplicateCount,
        invalidStates: invalidStateCount,
        burstStatuses,
        elapsedSec: Number(elapsedSec.toFixed(2)),
        achievedOrdersPerMin: achievedRpm,
        latencyMs: { p50, p95 },
      },
      null,
      2,
    ),
  );

  if (errors > 0 || duplicateCount > 0 || invalidStateCount > 0 || achievedRpm < TARGET_RPM) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("[load-test] gagal:", err);
  process.exit(1);
});
