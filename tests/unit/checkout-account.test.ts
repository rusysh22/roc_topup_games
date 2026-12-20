import { describe, expect, it } from "vitest";

import {
  countryCodeOf,
  isValidEmail,
  normalizePhoneIntl,
  normalizeWhatsApp,
  validateAccount,
  validateField,
  type AccountFieldRule,
} from "../../apps/web/src/lib/checkout/account";
import { contentLines } from "../../apps/web/src/lib/checkout/content";
import { feeRuleText } from "../../apps/web/src/lib/checkout/totals";

const userId: AccountFieldRule = {
  key: "userId",
  type: "number",
  regex: "^\\d{6,12}$",
  options: [],
};
const zoneId: AccountFieldRule = {
  key: "zoneId",
  type: "number",
  regex: "^\\d{3,5}$",
  options: [],
};
const server: AccountFieldRule = {
  key: "server",
  type: "select",
  regex: "",
  options: ["Asia", "America"],
};

describe("validateField (CHK-02)", () => {
  it("wajib diisi (spasi saja = kosong)", () => {
    expect(validateField(userId, "   ")).toBe("required");
  });
  it("regex dari CMS", () => {
    expect(validateField(userId, "12345")).toBe("format");
    expect(validateField(userId, "12345678")).toBeNull();
    expect(validateField(userId, " 12345678 ")).toBeNull(); // di-trim
  });
  it("select hanya menerima opsi dari daftar", () => {
    expect(validateField(server, "Asia")).toBeNull();
    expect(validateField(server, "Mars")).toBe("option");
  });
  it("number tanpa regex tetap hanya digit", () => {
    expect(validateField({ ...userId, regex: "" }, "12a")).toBe("format");
  });
  it("text tanpa regex: cukup terisi", () => {
    expect(
      validateField({ key: "nick", type: "text", regex: "", options: [] }, "Raka GG"),
    ).toBeNull();
  });
  it("terlalu panjang ditolak", () => {
    expect(
      validateField({ key: "nick", type: "text", regex: "", options: [] }, "x".repeat(65)),
    ).toBe("tooLong");
  });
  it("regex rusak dari data lama tidak memblokir pembeli", () => {
    expect(validateField({ ...userId, regex: "([" }, "123")).toBeNull();
  });
});

describe("validateAccount", () => {
  it("mengembalikan nilai ter-trim, membuang kunci di luar skema", () => {
    const r = validateAccount([userId, zoneId], {
      userId: " 12345678",
      zoneId: "2345",
      extra: "x",
    });
    expect(r).toEqual({ ok: true, values: { userId: "12345678", zoneId: "2345" }, errors: {} });
  });
  it("mengumpulkan semua error", () => {
    const r = validateAccount([userId, zoneId], { userId: "12" });
    expect(r.ok).toBe(false);
    expect(r.errors).toEqual({ userId: "format", zoneId: "required" });
  });
  it("nilai non-string dianggap kosong", () => {
    expect(validateAccount([userId], { userId: 12345678 }).errors).toEqual({ userId: "required" });
  });
  it("skema kosong selalu valid", () => {
    expect(validateAccount([], {}).ok).toBe(true);
  });
});

describe("normalizeWhatsApp (CHK-16)", () => {
  it.each([
    ["081234567890", "6281234567890"],
    ["0812-3456-7890", "6281234567890"],
    ["0812 3456 7890", "6281234567890"],
    ["+62 812 3456 7890", "6281234567890"],
    ["6281234567890", "6281234567890"],
    ["81234567890", "6281234567890"],
    ["(0812) 345.678", "62812345678"],
  ])("%s → %s", (input, expected) => {
    expect(normalizeWhatsApp(input)).toBe(expected);
  });

  it.each(["", "abc", "0212345678", "0812", "08123456789012345", "+1 415 555 0100"])(
    "%s ditolak",
    (input) => {
      expect(normalizeWhatsApp(input)).toBeNull();
    },
  );
});

describe("isValidEmail", () => {
  it("kosong = valid (opsional)", () => expect(isValidEmail("  ")).toBe(true));
  it("format sederhana", () => {
    expect(isValidEmail("nama@contoh.com")).toBe(true);
    expect(isValidEmail("nama@contoh")).toBe(false);
    expect(isValidEmail("nama contoh@x.com")).toBe(false);
  });
});

describe("contentLines (cara top up / S&K dari CMS)", () => {
  it("satu baris = satu poin, nomor & bullet dibuang, baris kosong diabaikan", () => {
    expect(contentLines("1. Masukkan ID.\n\n2) Pilih nominal.\n- Bayar\n• Selesai")).toEqual([
      "Masukkan ID.",
      "Pilih nominal.",
      "Bayar",
      "Selesai",
    ]);
  });
  it("angka di tengah kalimat tidak dibuang", () => {
    expect(contentLines("Item masuk dalam 1 menit.")).toEqual(["Item masuk dalam 1 menit."]);
  });
});

describe("normalizePhoneIntl — WhatsApp opsional + kode negara (feedback klien)", () => {
  it("+62 memakai aturan Indonesia", () => {
    expect(normalizePhoneIntl("62", "0812-3456-7890")).toBe("6281234567890");
    expect(normalizePhoneIntl("62", "12345")).toBeNull();
  });
  it("negara lain: 0 depan dibuang, kode negara tidak digandakan", () => {
    expect(normalizePhoneIntl("60", "012-345 6789")).toBe("60123456789");
    expect(normalizePhoneIntl("60", "+60123456789")).toBe("60123456789");
    expect(normalizePhoneIntl("65", "91234567")).toBe("6591234567");
    expect(normalizePhoneIntl("65", "+60123456789")).toBeNull();
    expect(normalizePhoneIntl("65", "12a45")).toBeNull();
  });
  it("kode negara dari nomor tersimpan", () => {
    expect(countryCodeOf("6281234567890")).toBe("62");
    expect(countryCodeOf("6591234567")).toBe("65");
    expect(countryCodeOf("")).toBe("62");
  });
});

describe("feeRuleText — biaya metode sebelum nominal dipilih", () => {
  const base = {
    code: "X",
    group: "QRIS" as const,
    name: { id: "X", en: "X" },
    feeFlat: 0n,
    feeBp: 0,
    feePaidBy: "BUYER" as const,
    minAmount: 0n,
    maxAmount: 0n,
  };
  it("persen, flat, gabungan, dan tanpa biaya", () => {
    expect(feeRuleText({ ...base, feeBp: 70 }, "id")).toBe("0,7%");
    expect(feeRuleText({ ...base, feeFlat: 4000n }, "id")).toBe("Rp 4.000");
    expect(feeRuleText({ ...base, feeBp: 150, feeFlat: 1000n }, "en")).toBe("1.5% + IDR 1,000");
    expect(feeRuleText({ ...base, feeBp: 100 }, "id")).toBe("1%");
    expect(feeRuleText({ ...base, feeBp: 70, feePaidBy: "STORE" }, "id")).toBeNull();
    expect(feeRuleText(base, "id")).toBeNull();
  });
});
