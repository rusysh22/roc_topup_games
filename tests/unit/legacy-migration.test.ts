import bcrypt from "bcryptjs";
import { describe, expect, it } from "vitest";

import {
  isLegacyHash,
  legacyPasswordForms,
  verifyLegacyPassword,
} from "../../apps/web/src/lib/auth/legacy-password";
import { validateLegacyCsv } from "../../apps/web/src/lib/migration/legacy-csv";

/** D-049 & D-051: tier dan password situs lama MapleCGG. */

// Contoh resmi dokumentasi PHP `password_verify` (hash `$2y$` buatan PHP, bukan bcryptjs).
const PHP_HASH = "$2y$07$BCryptRequires22Chrcte/VlQH0piJtjXl.0t1XkA8pw9dMXTpOq";

describe("password situs lama", () => {
  it("mengenali hash bcrypt PHP dan mencocokkannya", async () => {
    expect(isLegacyHash(PHP_HASH)).toBe(true);
    expect(await verifyLegacyPassword(PHP_HASH, "rasmuslerdorf")).toBe(true);
    expect(await verifyLegacyPassword(PHP_HASH, "rasmuslerdorg")).toBe(false);
  });

  it("menolak hash lain (scrypt bawaan, kosong)", async () => {
    expect(isLegacyHash("a1b2:c3d4")).toBe(false);
    expect(await verifyLegacyPassword("", "x")).toBe(false);
  });

  it("password biasa hanya butuh satu percobaan", () => {
    expect(legacyPasswordForms("Rahasia-123!")).toEqual(["Rahasia-123!"]);
  });

  it("password berkarakter khusus cocok dalam semua bentuk yang pernah disimpan PHP", async () => {
    const typed = `a&b'c"<d>\\`;
    const stored = [typed, `a&b\\'c\\"<d>\\\\`, `a&amp;b&#039;c&quot;&lt;d&gt;\\\\`];
    for (const form of stored) {
      const hash = bcrypt.hashSync(form, 4);
      expect(await verifyLegacyPassword(hash, typed)).toBe(true);
      expect(await verifyLegacyPassword(hash, `${typed}x`)).toBe(false);
    }
  });
});

describe("CSV migrasi: tier & password_hash", () => {
  const head = "legacy_id,name,email,phone,balance,points,tier,password_hash\n";

  it("menerima level baru dan hash bcrypt", () => {
    const { rows, errors } = validateLegacyCsv(
      `${head}1,Ani,ani@x.test,0812345678,1000,5,common,${PHP_HASH}\n2,Budi,budi@x.test,,0,0,reseller,\n`,
    );
    expect(errors).toEqual([]);
    expect(rows.map((r) => [r.tier, r.passwordHash])).toEqual([
      ["COMMON", PHP_HASH],
      ["RESELLER", null],
    ]);
  });

  it("menolak tier tak dikenal dan hash yang bukan bcrypt", () => {
    const { rows, errors } = validateLegacyCsv(
      `${head}1,Ani,ani@x.test,,0,0,GOLD,\n2,Budi,budi@x.test,,0,0,,polos123\n`,
    );
    expect(rows).toEqual([]);
    expect(errors.map((e) => e.field)).toEqual(["tier", "password_hash"]);
  });

  it("CSV lama tanpa kolom password_hash tetap sah", () => {
    const { rows, errors } = validateLegacyCsv("legacy_id,email\n1,ani@x.test\n");
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({ tier: "COMMON", passwordHash: null });
  });
});
