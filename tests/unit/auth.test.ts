import { describe, expect, it } from "vitest";

import { base32 } from "../../apps/web/src/lib/auth/dev-credentials";
import { requestedPathWithin, safeNext } from "../../apps/web/src/lib/auth/safe-next";
import { resolveAuthSecret } from "../../apps/web/src/lib/auth/secret";
import { cmsSessionExpired } from "../../apps/web/src/lib/auth/cms-session";
import { cmsInviteMail, otpMail } from "../../apps/web/src/server/mail/templates";

describe("safeNext — tujuan setelah masuk", () => {
  it("menerima path internal", () => {
    expect(safeNext("/id/account", "/id")).toBe("/id/account");
    expect(safeNext("/en/topup/x?y=1", "/en")).toBe("/en/topup/x?y=1");
  });
  it("menolak open redirect & nilai aneh", () => {
    for (const bad of [
      null,
      undefined,
      "",
      "https://evil.test",
      "//evil.test",
      "/\\evil.test",
      "javascript:alert(1)",
      "/ spasi",
      `/${"a".repeat(600)}`,
    ]) {
      expect(safeNext(bad, "/id")).toBe("/id");
    }
  });
});

describe("otpMail — template email OTP", () => {
  it("bahasa Indonesia: kode di subjek & isi, masa berlaku", () => {
    const m = otpMail({
      to: "a@b.test",
      otp: "123456",
      purpose: "email-verification",
      locale: "id",
      minutes: 10,
    });
    expect(m.to).toBe("a@b.test");
    expect(m.subject).toContain("123456");
    expect(m.text).toContain("123456");
    expect(m.text).toContain("10 menit");
    expect(m.html).toContain('lang="id"');
  });
  it("English per tujuan", () => {
    const m = otpMail({
      to: "a@b.test",
      otp: "654321",
      purpose: "forget-password",
      locale: "en",
      minutes: 10,
    });
    expect(m.subject).toBe("Your password reset code: 654321");
    expect(m.text).toContain("10 minutes");
  });
  it("tidak menyisipkan HTML mentah", () => {
    const m = otpMail({ to: "x", otp: "<b>1</b>", purpose: "sign-in", locale: "id", minutes: 5 });
    expect(m.html).not.toContain("<b>1</b>");
  });
});

describe("requestedPathWithin", () => {
  it("hanya menerima path di bawah scope", () => {
    expect(requestedPathWithin("/id/account/game-ids", "/id/account", "/id/account")).toBe(
      "/id/account/game-ids",
    );
    expect(requestedPathWithin("/id/account?x=1", "/id/account", "/f")).toBe("/id/account?x=1");
    expect(requestedPathWithin("/id/accountx", "/id/account", "/f")).toBe("/f");
    expect(requestedPathWithin("//evil.test/id/account", "/id/account", "/f")).toBe("/f");
    expect(requestedPathWithin(null, "/id/account", "/f")).toBe("/f");
  });
});

describe("sesi CMS 12 jam (09 §5)", () => {
  it("berlaku sampai tepat 12 jam, kedaluwarsa sesudahnya", () => {
    const start = new Date("2026-12-16T00:00:00Z");
    const h = 60 * 60 * 1000;
    expect(cmsSessionExpired(start, start.getTime() + 11 * h)).toBe(false);
    expect(cmsSessionExpired(start, start.getTime() + 12 * h)).toBe(false);
    expect(cmsSessionExpired(start, start.getTime() + 12 * h + 1)).toBe(true);
  });
});

describe("undangan CMS", () => {
  it("bilingual, menyebut peran & tautan, HTML di-escape", () => {
    const id = cmsInviteMail({
      to: "a@b.test",
      inviter: "Owner <x>",
      role: "CS",
      link: "https://rd.test/id/cms/login",
      locale: "id",
    });
    expect(id.subject).toContain("Undangan");
    expect(id.text).toContain("sebagai CS");
    expect(id.text).toContain("https://rd.test/id/cms/login");
    expect(id.html).not.toContain("<x>");
    const en = cmsInviteMail({
      to: "a@b.test",
      inviter: "O",
      role: "Support",
      link: "l",
      locale: "en",
    });
    expect(en.text).toContain("as Support");
  });
});

describe("base32 (URI otpauth seed dev)", () => {
  it("RFC 4648 tanpa padding", () => {
    expect(base32("foobar")).toBe("MZXW6YTBOI");
    expect(base32("f")).toBe("MY");
  });
});

describe("resolveAuthSecret", () => {
  const strong = "x".repeat(32);
  it("memakai kunci env bila ≥ 32 karakter", () => {
    expect(resolveAuthSecret({ NODE_ENV: "production", BETTER_AUTH_SECRET: strong })).toBe(strong);
  });
  it("production tanpa kunci (atau terlalu pendek) gagal jujur", () => {
    expect(() => resolveAuthSecret({ NODE_ENV: "production" })).toThrow(/BETTER_AUTH_SECRET/);
    expect(() =>
      resolveAuthSecret({ NODE_ENV: "production", BETTER_AUTH_SECRET: "pendek" }),
    ).toThrow();
  });
  it("fase next build & development memakai kunci lokal", () => {
    const build = resolveAuthSecret({
      NODE_ENV: "production",
      NEXT_PHASE: "phase-production-build",
    });
    expect(build).not.toBe(strong);
    expect(resolveAuthSecret({ NODE_ENV: "development" })).toBe(build);
  });
});
