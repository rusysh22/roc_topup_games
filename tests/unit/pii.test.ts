import { describe, expect, it } from "vitest";

import {
  decryptPii,
  encryptPii,
  isEncrypted,
  phoneLookupHash,
} from "../../apps/web/src/lib/pii/crypto";
import { decryptPiiResult, transformPiiArgs } from "../../apps/web/src/lib/pii/prisma-pii";

describe("enkripsi PII (R12)", () => {
  it("mengenkripsi dengan IV acak dan bisa dibuka lagi", () => {
    const a = encryptPii("6281234567890");
    const b = encryptPii("6281234567890");
    expect(isEncrypted(a)).toBe(true);
    expect(a).not.toBe(b);
    expect(a).not.toContain("81234567890");
    expect(decryptPii(a)).toBe("6281234567890");
  });

  it("kosong tetap kosong, nilai polos lama terbaca apa adanya", () => {
    expect(encryptPii("")).toBe("");
    expect(decryptPii("6281234567890")).toBe("6281234567890");
    expect(phoneLookupHash("")).toBe("");
  });

  it("sidik deterministik dan tidak memuat nomor", () => {
    const h = phoneLookupHash("6281234567890");
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(phoneLookupHash("6281234567890")).toBe(h);
    expect(phoneLookupHash("6281234567891")).not.toBe(h);
  });

  it("menolak teks terenkripsi yang diubah (GCM)", () => {
    const enc = encryptPii("6281234567890");
    const tampered = enc.slice(0, -2) + (enc.endsWith("A") ? "BB" : "AA");
    expect(() => decryptPii(tampered)).toThrow();
  });
});

describe("transformasi query Prisma (R12)", () => {
  it("data: phone dienkripsi + phoneHash, recipient dienkripsi", () => {
    const out = transformPiiArgs({
      data: {
        phone: "6281234567890",
        name: "A",
        notifications: { create: { recipient: "62812" } },
      },
    }) as { data: Record<string, unknown> };
    expect(isEncrypted(out.data.phone)).toBe(true);
    expect(out.data.phoneHash).toBe(phoneLookupHash("6281234567890"));
    const nested = (out.data.notifications as { create: { recipient: string } }).create;
    expect(isEncrypted(nested.recipient)).toBe(true);
  });

  it("where: phone → phoneHash, termasuk OR, relasi & in", () => {
    const out = transformPiiArgs({
      where: {
        OR: [{ phone: "6281" }, { user: { phone: { in: ["6282", "6283"] } } }],
        email: { not: "x" },
      },
    }) as { where: { OR: Record<string, unknown>[]; email: unknown } };
    expect(out.where.OR[0]).toEqual({ phoneHash: phoneLookupHash("6281") });
    expect(out.where.OR[1]).toEqual({
      user: { phoneHash: { in: [phoneLookupHash("6282"), phoneLookupHash("6283")] } },
    });
    expect(out.where.email).toEqual({ not: "x" });
  });

  it("upsert: where & create & update diproses, select dibiarkan", () => {
    const out = transformPiiArgs({
      where: { id: "1" },
      create: { phone: "6281" },
      update: { phone: { set: "6282" } },
      select: { phone: true, orders: { where: { phone: "6283" } } },
    }) as Record<string, Record<string, unknown>>;
    expect(isEncrypted(out.create!.phone)).toBe(true);
    expect(out.update!.phoneHash).toEqual({ set: phoneLookupHash("6282") });
    expect(out.select!.phone).toBe(true);
    expect((out.select!.orders as { where: unknown }).where).toEqual({
      phoneHash: phoneLookupHash("6283"),
    });
  });

  it("pencarian sebagian nomor ditolak", () => {
    expect(() => transformPiiArgs({ where: { phone: { contains: "812" } } })).toThrow();
  });

  it("hasil bertingkat didekripsi", () => {
    const row = {
      id: "o1",
      phone: encryptPii("6281234567890"),
      total: 1000n,
      createdAt: new Date(0),
      user: { phone: encryptPii("6289999999999") },
      notifications: [{ recipient: encryptPii("62811") }],
    };
    const out = decryptPiiResult(row);
    expect(out.phone).toBe("6281234567890");
    expect(out.user.phone).toBe("6289999999999");
    expect(out.notifications[0]!.recipient).toBe("62811");
    expect(out.total).toBe(1000n);
    expect(out.createdAt).toBeInstanceOf(Date);
  });
});
