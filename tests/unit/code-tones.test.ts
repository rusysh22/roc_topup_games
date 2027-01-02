import { describe, expect, it } from "vitest";

import { CODES } from "../../apps/web/src/i18n/codes";

/**
 * Feedback klien: warna status jangan ada yang sama dalam satu kelompok (mis. "Dibayar" dan
 * "Diproses" dulu sama-sama biru). Pengecualian sengaja:
 * - auditEntity: nama tabel, bukan status → netral.
 * - auditAction: 20+ aksi > jumlah warna; dikelompokkan per makna (lihat codes.ts).
 * - orderEvent: isi linimasa pesanan (18 kejadian), bukan status; dikelompokkan per makna.
 * - securityType & integrityIssue: jenis kejadian, bukan status; warnanya mengikuti tingkat bahaya.
 * - securityTarget, period, sealSource, trailActor, pageKind, device: nama pilihan/kategori → netral.
 * - announcementTone volt/fog: kode lama (sebelum R9) yang dibaca sebagai "info", tidak ditawarkan lagi.
 */
const EXEMPT = new Set([
  "auditEntity",
  "auditAction",
  "orderEvent",
  "securityType",
  "securityTarget",
  "integrityIssue",
  "period",
  "sealSource",
  "trailActor",
  "pageKind",
  "device",
]);
const LEGACY: Record<string, string[]> = { announcementTone: ["volt", "fog"] };

describe("nada label status (D-044 rev.)", () => {
  for (const [domain, entries] of Object.entries(CODES)) {
    if (EXEMPT.has(domain)) continue;
    it(`${domain}: tiap kode warna berbeda`, () => {
      const seen = new Map<string, string>();
      const clashes: string[] = [];
      for (const [code, entry] of Object.entries(entries as Record<string, { tone: string }>)) {
        if (LEGACY[domain]?.includes(code)) continue;
        const prev = seen.get(entry.tone);
        if (prev) clashes.push(`${prev} & ${code} = ${entry.tone}`);
        else seen.set(entry.tone, code);
      }
      expect(clashes).toEqual([]);
    });
  }
});
