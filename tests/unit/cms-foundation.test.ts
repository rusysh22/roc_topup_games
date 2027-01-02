import { describe, expect, it } from "vitest";

import { filterNav } from "../../apps/web/src/components/layout/nav-filter";
import { openAuditData, sealAuditData } from "../../apps/web/src/lib/audit-data";
import {
  isPrivateMedia,
  mediaSignature,
  verifyMediaSignature,
} from "../../apps/web/src/lib/media-token";
import { bpToPct, pctToBp } from "../../apps/web/src/lib/percent";

const NAV = [
  { id: "orders", label: "Pesanan", items: [{ label: "Semua pesanan" }, { label: "Refund" }] },
  { id: "catalog", label: "Katalog", items: [{ label: "Game" }, { label: "SKU" }] },
];

describe("pencarian menu sidebar (D-072)", () => {
  it("kosong → semua menu tampil", () => {
    expect(filterNav(NAV, "  ")).toEqual(NAV);
  });
  it("mencocokkan nama menu tanpa peduli huruf besar", () => {
    expect(filterNav(NAV, "sku")).toEqual([
      { id: "catalog", label: "Katalog", items: [{ label: "SKU" }] },
    ]);
  });
  it("nama grup menampilkan seluruh isinya, kata boleh gabungan", () => {
    expect(filterNav(NAV, "katalog")[0]!.items).toHaveLength(2);
    expect(filterNav(NAV, "refund pesanan")[0]!.items).toEqual([{ label: "Refund" }]);
  });
  it("tidak ada yang cocok → kosong", () => {
    expect(filterNav(NAV, "zzz")).toEqual([]);
  });
});

describe("persen ↔ basis poin", () => {
  it("bolak-balik tanpa kehilangan nilai", () => {
    expect(bpToPct(750, "id")).toBe("7,5");
    expect(bpToPct(750, "en")).toBe("7.5");
    for (const bp of [0, 1, 750, 1000, 10_000]) expect(pctToBp(bpToPct(bp, "id"))).toBe(bp);
  });
  it("menolak bukan angka dan minus", () => {
    expect(pctToBp("abc")).toBeNull();
    expect(pctToBp("-1")).toBeNull();
  });
});

describe("tautan bukti kirim & refund (D-072)", () => {
  const now = Date.UTC(2026, 11, 31, 10, 20);
  const read = (q: string) => {
    const p = new URLSearchParams(q);
    return [p.get("e"), p.get("s")] as const;
  };

  it("hanya folder bukti yang privat", () => {
    expect(isPrivateMedia("proofs/a.png")).toBe(true);
    expect(isPrivateMedia("refunds/a.png")).toBe(true);
    expect(isPrivateMedia("games/a.png")).toBe(false);
  });
  it("berlaku 2–3 jam dan stabil dalam jam yang sama", () => {
    const [e, s] = read(mediaSignature("proofs/a.png", now));
    expect(verifyMediaSignature("proofs/a.png", e, s, now)).toBe(true);
    expect(verifyMediaSignature("proofs/a.png", e, s, now + 2 * 3_600_000)).toBe(true);
    expect(verifyMediaSignature("proofs/a.png", e, s, now + 3 * 3_600_000)).toBe(false);
    expect(mediaSignature("proofs/a.png", now + 60_000)).toBe(mediaSignature("proofs/a.png", now));
  });
  it("menolak kunci lain, masa berlaku yang diubah, dan tanpa tanda tangan", () => {
    const [e, s] = read(mediaSignature("proofs/a.png", now));
    expect(verifyMediaSignature("proofs/b.png", e, s, now)).toBe(false);
    expect(verifyMediaSignature("proofs/a.png", String(Number(e) + 1), s, now)).toBe(false);
    expect(verifyMediaSignature("proofs/a.png", null, null, now)).toBe(false);
  });
});

describe("data pelanggan di log audit (D-072)", () => {
  const row = {
    phone: "6281234567890",
    email: "pembeli@example.test",
    tier: "COMMON",
    points: 5,
    list: [{ phone: "" }],
  };

  it("nomor HP disimpan terenkripsi, sisanya apa adanya", () => {
    const sealed = sealAuditData(row) as typeof row;
    expect(JSON.stringify(sealed)).not.toContain("81234567890");
    expect(sealed).toMatchObject({ tier: "COMMON", points: 5, list: [{ phone: "" }] });
    expect(openAuditData(sealed, "User", true)).toEqual(row);
  });
  it("peran tanpa izin kontak penuh melihat versi tersamar", () => {
    const text = JSON.stringify(openAuditData(sealAuditData(row), "User", false));
    expect(text).not.toContain("6281234567890");
    expect(text).not.toContain("pembeli@");
    expect(text).toContain("7890");
  });
  it("baris lama yang masih polos tetap terbaca dan ikut disamarkan", () => {
    expect(openAuditData({ phone: "6281234567890" }, "User", true)).toEqual({
      phone: "6281234567890",
    });
    const blocked = { kind: "PHONE", value: "6281234567890" };
    expect(openAuditData(blocked, "BlacklistEntry", false)).toEqual({
      kind: "PHONE",
      value: "6281•••7890",
    });
    expect(openAuditData(null, "User", false)).toBeNull();
  });
});
