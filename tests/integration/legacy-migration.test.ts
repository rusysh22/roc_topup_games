import { randomUUID } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import type { LegacyUserRow } from "@/lib/migration/legacy-csv";
import { afterSignIn, dismissSecurityPrompt } from "@/server/account/security-prompt";
import { setTransactionPin } from "@/server/account/pin";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { importLegacyUsers } from "@/server/migration/legacy-import";

/** D-049, D-051, D-052: migrasi pengguna lama, masuk dengan password lama, saran keamanan. */

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ set: () => undefined, get: () => undefined, toString: () => "" }),
}));

const PHP_HASH = "$2y$07$BCryptRequires22Chrcte/VlQH0piJtjXl.0t1XkA8pw9dMXTpOq";

function row(over: Partial<LegacyUserRow> = {}): LegacyUserRow {
  const id = randomUUID();
  return {
    line: 2,
    legacyId: id,
    name: "Pelanggan Lama",
    email: `lama-${id}@example.test`,
    phone: "",
    balance: 15_000n,
    points: 20,
    tier: "RESELLER",
    passwordHash: PHP_HASH,
    ...over,
  };
}

const credentialOf = (email: string) =>
  db.account.findFirst({ where: { providerId: "credential", user: { email } } });

describe("importLegacyUsers", () => {
  it("membawa tier, saldo, poin & password; dijalankan ulang tidak menggandakan", async () => {
    const r = row();
    const first = await importLegacyUsers([r], { apply: true });
    expect(first.reconciliation?.matches).toBe(true);
    const again = await importLegacyUsers([r], { apply: true });
    expect(again.results[0]).toMatchObject({ user: "existing", balance: "already" });

    const user = await db.user.findUniqueOrThrow({
      where: { email: r.email },
      include: { wallet: true, accounts: true },
    });
    expect(user.tier).toBe("RESELLER");
    expect(user.wallet?.balance).toBe(15_000n);
    expect(user.pointBalance).toBe(20);
    expect(user.accounts).toHaveLength(1);
  });

  it("dry-run tidak menulis apa pun", async () => {
    const r = row();
    await importLegacyUsers([r], { apply: false });
    expect(await db.user.count({ where: { email: r.email } })).toBe(0);
  });

  it("akun yang sudah ada di sistem baru tidak diberi password lama", async () => {
    const r = row();
    await db.user.create({ data: { id: `u-${randomUUID()}`, email: r.email, name: "Baru" } });
    await importLegacyUsers([r], { apply: true });
    expect(await credentialOf(r.email)).toBeNull();
  });
});

describe("masuk dengan password lama", () => {
  it("password salah ditolak; benar diterima dan hash diperbarui ke scrypt", async () => {
    const r = row();
    await importLegacyUsers([r], { apply: true });
    const signIn = (password: string) =>
      auth.api.signInEmail({ body: { email: r.email, password } });

    await expect(signIn("salah-total")).rejects.toThrow();
    expect((await credentialOf(r.email))?.password).toBe(PHP_HASH);

    expect((await signIn("rasmuslerdorf")).user.email).toBe(r.email);
    expect((await credentialOf(r.email))?.password).not.toMatch(/^\$2/);
    expect((await signIn("rasmuslerdorf")).user.email).toBe(r.email);
  });
});

describe("saran PIN & 2FA setelah masuk", () => {
  it("muncul sampai ditutup, dan tidak muncul untuk akun tanpa password", async () => {
    const r = row();
    const noPassword = row({ passwordHash: null });
    await importLegacyUsers([r, noPassword], { apply: true });
    const id = async (email: string) => (await db.user.findUniqueOrThrow({ where: { email } })).id;
    const userId = await id(r.email);

    const prompt = "/id/auth/secure?next=%2Fid%2Faccount";
    expect(await afterSignIn(userId, "id", "/id/account")).toBe(prompt);
    // PIN saja belum cukup: 2FA masih disarankan.
    await setTransactionPin(userId, "482915");
    expect(await afterSignIn(userId, "id", "/id/account")).toBe(prompt);
    await dismissSecurityPrompt(userId);
    expect(await afterSignIn(userId, "id", "/id/account")).toBe("/id/account");

    expect(await afterSignIn(await id(noPassword.email), "id", "/id/account")).toBe("/id/account");
  });
});
