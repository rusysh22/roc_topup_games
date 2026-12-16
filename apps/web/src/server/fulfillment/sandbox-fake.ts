import "server-only";

import type { AccountChecker } from "./types";

/**
 * Adapter supplier SANDBOX_FAKE — PALSU, hanya untuk development (01 aturan adapter, 10 §2).
 * Tidak menghubungi supplier mana pun. Nonaktif di production (lihat `adapterFor`).
 *
 * Aturan simulasi cek ID (deterministik, agar bisa diuji):
 * - nilai field pertama diawali "000" → tidak ditemukan
 * - selain itu → nickname contoh yang stabil untuk ID yang sama
 */

const NAMES = ["Raka", "Nadia", "Bima", "Sari", "Dimas", "Ayu", "Fajar", "Putri", "Reza", "Lina"];
const TAGS = ["GG", "Pro", "ID", "X", "Max", "Zen", "Kai", "Neo"];

function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const sandboxFake: AccountChecker = {
  code: "SANDBOX_FAKE",
  sandbox: true,
  async checkAccount(game, account) {
    await delay(500);
    const first = Object.values(account)[0] ?? "";
    if (first.startsWith("000")) return { ok: false };
    const h = hash(`${game}|${Object.values(account).join("|")}`);
    const nickname = `${NAMES[h % NAMES.length]}${TAGS[(h >>> 8) % TAGS.length]}${(h >>> 16) % 100}`;
    return { ok: true, nickname };
  },
};
