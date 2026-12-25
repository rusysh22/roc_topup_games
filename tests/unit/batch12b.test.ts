import { createHmac } from "node:crypto";

import { describe, expect, it } from "vitest";

import { parseLoginId } from "../../apps/web/src/lib/auth/login-id";
import { usernameCandidates, usernameProblem } from "../../apps/web/src/lib/auth/username";
import { isWeakPin, validatePin } from "../../apps/web/src/lib/pin";
import {
  hashApiKey,
  parseIpList,
  readApiKey,
  signCallback,
  validCallbackUrl,
} from "../../apps/web/src/lib/reseller/api-utils";

describe("parseLoginId — masuk dengan email atau nomor WA (D-040)", () => {
  it("email dinormalkan huruf kecil", () => {
    expect(parseLoginId("  Raka@Example.TEST ")).toEqual({
      kind: "email",
      value: "raka@example.test",
    });
  });
  it("nomor Indonesia 08… / +62… / 62… → 628…", () => {
    for (const raw of ["081234567890", "+62 812-3456-7890", "6281234567890"]) {
      expect(parseLoginId(raw)).toEqual({ kind: "phone", value: "6281234567890" });
    }
  });
  it("nomor luar negeri wajib pakai +kode", () => {
    expect(parseLoginId("+60123456789")).toEqual({ kind: "phone", value: "60123456789" });
    expect(parseLoginId("60123456789")).toBeNull();
  });
  it("menolak isian tidak valid", () => {
    for (const raw of ["", "ra", "raka@", "12345", "+0123", "raka gamer"]) {
      expect(parseLoginId(raw)).toBeNull();
    }
  });
  it("username (D-042): huruf kecil, @ boleh di depan, tidak tertukar dengan nomor", () => {
    expect(parseLoginId("@Raka.Gamer")).toEqual({ kind: "username", value: "raka.gamer" });
    expect(parseLoginId("raka_27")).toEqual({ kind: "username", value: "raka_27" });
    expect(parseLoginId("081234567890")?.kind).toBe("phone");
  });
});

describe("username (D-042)", () => {
  it("aturan bentuk", () => {
    expect(usernameProblem("ab")).toBe("length");
    expect(usernameProblem("a".repeat(21))).toBe("length");
    expect(usernameProblem("_raka")).toBe("chars");
    expect(usernameProblem("raka..gamer")).toBe("chars");
    expect(usernameProblem("12345")).toBe("chars");
    expect(usernameProblem("admin")).toBe("reserved");
    expect(usernameProblem("Raka.Gamer")).toBeNull();
  });
  it("saran dari nama & email selalu valid, unik, dan berubah dengan seed", () => {
    const a = usernameCandidates("Raka Pratama Putra", "raka.p@example.test", 1);
    expect(a[0]).toBe("rakapratamaputra");
    expect(a).toContain("raka.pratama.putra");
    expect(new Set(a).size).toBe(a.length);
    for (const u of a) expect(usernameProblem(u)).toBeNull();
    expect(usernameCandidates("Raka", "", 2)).not.toEqual(usernameCandidates("Raka", "", 3));
    expect(usernameCandidates("Zoë Ångström").length).toBeGreaterThan(0);
    expect(usernameCandidates("").every((u) => usernameProblem(u) === null)).toBe(true);
  });
});

describe("PIN transaksi (D-039)", () => {
  it("menolak PIN lemah & format salah", () => {
    expect(isWeakPin("111111")).toBe(true);
    expect(isWeakPin("123456")).toBe(true);
    expect(isWeakPin("654321")).toBe(true);
    expect(validatePin("12345", "12345")).toBe("format");
    expect(validatePin("482915", "482916")).toBe("match");
    expect(validatePin("482915", "482915")).toBeNull();
  });
});

describe("API reseller — helper murni (D-042)", () => {
  it("kunci dibaca dari Bearer atau X-API-Key", () => {
    expect(readApiKey(new Headers({ authorization: "Bearer rdk_abc" }))).toBe("rdk_abc");
    expect(readApiKey(new Headers({ "x-api-key": "rdk_xyz" }))).toBe("rdk_xyz");
    expect(readApiKey(new Headers())).toBe("");
  });

  it("hash kunci deterministik dan bukan kunci polos", () => {
    expect(hashApiKey("rdk_a")).toBe(hashApiKey("rdk_a"));
    expect(hashApiKey("rdk_a")).not.toContain("rdk_a");
    expect(hashApiKey("rdk_a")).toHaveLength(64);
  });

  it("tanda tangan callback = HMAC-SHA256(secret, timestamp.body)", () => {
    const body = '{"event":"order.status"}';
    const expected = createHmac("sha256", "s3cret").update(`1700000000.${body}`).digest("hex");
    expect(signCallback("s3cret", "1700000000", body)).toBe(expected);
  });

  it("whitelist IP: unik, valid, maks 20", () => {
    expect(parseIpList("203.0.113.10\n203.0.113.10, 2001:db8::1")).toEqual([
      "203.0.113.10",
      "2001:db8::1",
    ]);
    expect(parseIpList("")).toEqual([]);
    expect(parseIpList("bukan-ip")).toBeNull();
    expect(parseIpList(Array.from({ length: 21 }, (_, i) => `10.0.0.${i}`).join("\n"))).toBeNull();
  });

  it("URL callback wajib https (http hanya localhost di luar production)", () => {
    expect(validCallbackUrl("")).toBe(true);
    expect(validCallbackUrl("https://example.com/cb")).toBe(true);
    expect(validCallbackUrl("ftp://example.com")).toBe(false);
    expect(validCallbackUrl("http://example.com/cb")).toBe(false);
    expect(validCallbackUrl("http://localhost:4000/cb")).toBe(true);
  });
});
