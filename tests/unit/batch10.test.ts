import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../../apps/web/src/server/db", () => ({ db: {} }));
vi.mock("../../apps/web/src/server/audit", () => ({ writeAudit: async () => {} }));

import { toCsv } from "../../apps/web/src/lib/cms-url";
import { parseGatewayCsv } from "../../apps/web/src/server/cms/reconciliation";
import { normalizeBlacklistValue } from "../../apps/web/src/server/fraud/check";

describe("antifraud & blacklist normalizer (Batch 10)", () => {
  it("normalizes Indonesian WhatsApp numbers, emails, IPs, and trims game IDs", () => {
    expect(normalizeBlacklistValue("PHONE", "0812-3456-7890")).toBe("6281234567890");
    expect(normalizeBlacklistValue("PHONE", "+62 812 3456 7890")).toBe("6281234567890");
    expect(normalizeBlacklistValue("EMAIL", "  Fraud.User@Example.COM ")).toBe(
      "fraud.user@example.com",
    );
    expect(normalizeBlacklistValue("IP", " 192.168.1.10 ")).toBe("192.168.1.10");
    expect(normalizeBlacklistValue("GAME_ID", "  12345678/1234  ")).toBe("12345678/1234");
  });
});

describe("reconciliation CSV parser & formula-safe export (Batch 10)", () => {
  it("parses valid settlement lines and skips headers or malformed rows", () => {
    const raw = [
      "gatewayRef,amount,status",
      "GW-001,25000,PAID",
      '"GW-002","150.000",paid',
      "INVALID-LINE,not-a-number,PAID",
      "",
    ].join("\n");

    const parsed = parseGatewayCsv(raw);
    expect(parsed).toEqual([
      { gatewayRef: "GW-001", amount: 25_000n, status: "PAID" },
      { gatewayRef: "GW-002", amount: 150_000n, status: "PAID" },
    ]);
  });

  it("prefixes formula-triggering cells cleanly in report CSV exports", () => {
    const csv = toCsv(
      ["Invoice", "Reason"],
      [
        ["INV-1", "=CMD('calc')"],
        ["INV-2", "+1+1"],
        ["INV-3", "-100"],
        ["INV-4", "@SUM(A1)"],
      ],
    );
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("INV-1,'=CMD('calc')");
    expect(csv).toContain("INV-2,'+1+1");
    expect(csv).toContain("INV-3,'-100");
    expect(csv).toContain("INV-4,'@SUM(A1)");
  });
});
