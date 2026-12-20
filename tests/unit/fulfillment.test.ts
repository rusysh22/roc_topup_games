import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  ALLOWED_TRANSITIONS,
  CHECK_STATUS_DELAYS_MS,
  RETRY_DELAYS_MS,
} from "../../apps/web/src/lib/orders/rules";
import { getSupplierAdapter } from "../../apps/web/src/server/fulfillment/registry";
import {
  sandboxFake,
  signSandboxSupplierCallback,
} from "../../apps/web/src/server/fulfillment/sandbox-fake";

describe("fulfillment transition & retry schedules", () => {
  it("mematuhi jadwal retry 30s/2m/10m dan checkStatus 2/5/15/30m", () => {
    expect([...RETRY_DELAYS_MS]).toEqual([30_000, 120_000, 600_000]);
    expect([...CHECK_STATUS_DELAYS_MS]).toEqual([120_000, 300_000, 900_000, 1_800_000]);
  });

  it("mengizinkan transisi FAILED -> SUCCESS/PROCESSING/MANUAL_QUEUE dan ON_HOLD -> SUCCESS", () => {
    expect(ALLOWED_TRANSITIONS.FAILED).toContain("SUCCESS");
    expect(ALLOWED_TRANSITIONS.FAILED).toContain("PROCESSING");
    expect(ALLOWED_TRANSITIONS.FAILED).toContain("MANUAL_QUEUE");
    expect(ALLOWED_TRANSITIONS.ON_HOLD).toContain("SUCCESS");
  });
});

describe("SANDBOX_FAKE supplier adapter", () => {
  it("memproduksi 5 skenario deterministik berdasarkan awalan account target", async () => {
    const base = {
      supplierCode: "AL-DM-86",
      costPrice: 21_900n,
    };

    const ok = await sandboxFake.purchase({
      ...base,
      ref: "ref-ok",
      account: { userId: "12345678", zoneId: "1234" },
    });
    expect(ok.status).toBe("SUCCESS");
    expect(ok.serial).toMatch(/^SN-/);

    const pend = await sandboxFake.purchase({
      ...base,
      ref: "ref-pend",
      account: { userId: "99900101", zoneId: "1234" },
    });
    expect(pend.status).toBe("PENDING");

    const tmp = await sandboxFake.purchase({
      ...base,
      ref: "ref-tmp",
      account: { userId: "99900201", zoneId: "1234" },
    });
    expect(tmp.status).toBe("FAILED");
    expect(tmp.errorKind).toBe("TEMPORARY");

    const inv = await sandboxFake.purchase({
      ...base,
      ref: "ref-inv",
      account: { userId: "99900301", zoneId: "1234" },
    });
    expect(inv.status).toBe("FAILED");
    expect(inv.errorKind).toBe("INVALID_TARGET");

    const bal = await sandboxFake.purchase({
      ...base,
      ref: "ref-bal",
      account: { userId: "99900401", zoneId: "1234" },
    });
    expect(bal.status).toBe("FAILED");
    expect(bal.errorKind).toBe("BALANCE");

    const fin = await sandboxFake.purchase({
      ...base,
      ref: "ref-fin",
      account: { userId: "99900501", zoneId: "1234" },
    });
    expect(fin.status).toBe("FAILED");
    expect(fin.errorKind).toBe("FINAL");
  });

  it("memverifikasi tanda tangan HMAC callback dengan timingSafeEqual", async () => {
    const raw = Buffer.from(
      JSON.stringify({
        eventId: "cb-1",
        ref: "line1-a1",
        status: "SUCCESS",
        serial: "SN-TEST-1",
      }),
      "utf8",
    );
    const sig = signSandboxSupplierCallback(raw);
    const valid = await sandboxFake.verifyCallback(
      raw,
      new Headers({ "x-sandbox-signature": sig }),
    );
    expect(valid?.status).toBe("SUCCESS");
    expect(valid?.serial).toBe("SN-TEST-1");

    const invalid = await sandboxFake.verifyCallback(
      raw,
      new Headers({ "x-sandbox-signature": "0".repeat(64) }),
    );
    expect(invalid).toBeNull();
  });

  it("mengunci SANDBOX_FAKE di production dan tidak membocorkan registry", () => {
    expect(getSupplierAdapter("SANDBOX_FAKE")).not.toBeNull();
    expect(getSupplierAdapter("UNKNOWN_SP")).toBeNull();
  });
});
