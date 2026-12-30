import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Actor } from "@/server/audit";
import { listAudit, recordHistory } from "@/server/audit-log";
import { saveAccountSchema } from "@/server/catalog/account-schemas";
import { saveBanner } from "@/server/catalog/banners";
import { listCategories, saveCategory } from "@/server/catalog/categories";
import { saveGame } from "@/server/catalog/games";
import { saveSkuGroup } from "@/server/catalog/sku-groups";
import { applyCostChange, LOSS_GUARD, saveSku, setSkusActive } from "@/server/catalog/skus";
import { getProduct, getRelatedProducts } from "@/server/catalog/product";
import { searchStoreGames } from "@/server/catalog/search";
import { getHomeData } from "@/server/catalog/storefront";
import { db } from "@/server/db";
import { ForbiddenError } from "@/server/policy";

/**
 * Integrasi katalog (12 §BATCH 02): CRUD + izin di server + audit append-only + guard rugi
 * + storefront hanya menampilkan data publik. Berjalan di schema `rd_test`.
 */

const owner: Actor = { id: "owner-test", name: "Owner Tes", role: "OWNER" };
const ops: Actor = { id: "ops-test", name: "Ops Tes", role: "OPS" };
const cs: Actor = { id: "cs-test", name: "CS Tes", role: "CS" };
const content: Actor = { id: "content-test", name: "Konten Tes", role: "CONTENT" };

let seq = 0;
const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

let categoryId = "";
let supplierId = "";

const tiers = (p: [string, string], bp: [number, number] = [0, 0]) =>
  (
    [
      ["COMMON", 0],
      ["RESELLER", 1],
    ] as const
  ).map(([tier, i]) => ({
    tier,
    price: p[i],
    markupBp: bp[i],
    markupFlat: "0",
  }));

async function makeGame(status: "ACTIVE" | "DRAFT" = "ACTIVE") {
  const slug = `g-${uid()}`;
  const res = await saveGame(owner, null, {
    slug,
    nameId: `Game ${slug}`,
    categoryId,
    deliveryType: "AUTO",
    status,
  });
  if (!res.ok) throw new Error(JSON.stringify(res.errors));
  return { id: res.id, slug };
}

function skuInput(gameId: string, over: Record<string, unknown> = {}) {
  return {
    code: `T-${uid().toUpperCase()}`,
    gameId,
    nameId: "86 Diamond",
    deliveryType: "AUTO",
    active: "on",
    pricingMode: "MARKUP",
    roundTo: "100",
    supplierId,
    supplierCode: "x-86",
    costPrice: "21.900",
    tiers: tiers(["0", "0"], [800, 300]),
    ...over,
  };
}

beforeAll(async () => {
  const cat = await saveCategory(owner, null, {
    slug: `cat-${uid()}`,
    nameId: "Games",
    active: "on",
  });
  if (!cat.ok) throw new Error(JSON.stringify(cat.errors));
  categoryId = cat.id;
  supplierId = (
    await db.supplier.create({
      data: { code: `SUP-${uid()}`, name: "Sandbox", adapter: "SANDBOX_FAKE" },
    })
  ).id;
});

afterAll(async () => {
  await db.$disconnect();
});

describe("izin di server (09 §5)", () => {
  it("CS tidak boleh mengubah katalog — mutasi ditolak, tidak ada baris dibuat", async () => {
    const slug = `cs-${uid()}`;
    const res = await saveCategory(cs, null, { slug, nameId: "X", active: "on" });
    expect(res).toEqual({ ok: false, errors: { _form: "forbidden" } });
    expect(await db.category.count({ where: { slug } })).toBe(0);
  });

  it("CS tidak boleh membaca daftar katalog", async () => {
    await expect(listCategories(cs)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("Konten boleh banner, tidak boleh game", async () => {
    const banner = await saveBanner(content, null, {
      titleId: "Promo",
      status: "DRAFT",
      href: "/",
    });
    expect(banner.ok).toBe(true);
    const game = await saveGame(content, null, {
      slug: `c-${uid()}`,
      nameId: "X",
      categoryId,
      deliveryType: "AUTO",
      status: "DRAFT",
    });
    expect(game).toEqual({ ok: false, errors: { _form: "forbidden" } });
  });

  it("Ops boleh katalog, tidak boleh log audit", async () => {
    const res = await saveCategory(ops, null, {
      slug: `ops-${uid()}`,
      nameId: "Ops",
      active: "on",
    });
    expect(res.ok).toBe(true);
    await expect(listAudit(ops)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("CRUD + audit", () => {
  it("buat & ubah kategori menulis dua baris audit dengan before/after", async () => {
    const slug = `a-${uid()}`;
    const created = await saveCategory(owner, null, { slug, nameId: "Awal", active: "on" });
    if (!created.ok) throw new Error("gagal");
    const updated = await saveCategory(owner, created.id, { slug, nameId: "Akhir", active: "on" });
    expect(updated.ok).toBe(true);

    const history = await recordHistory(owner, "Category", created.id);
    expect(history.map((h) => h.action)).toEqual(["update", "create"]);
    expect((history[0]!.before as { nameId: string }).nameId).toBe("Awal");
    expect((history[0]!.after as { nameId: string }).nameId).toBe("Akhir");
    expect(history[0]!.actorName).toBe("Owner Tes");
  });

  it("slug kembar → kode `taken` pada field slug", async () => {
    const slug = `dup-${uid()}`;
    await saveCategory(owner, null, { slug, nameId: "A", active: "on" });
    expect(await saveCategory(owner, null, { slug, nameId: "B", active: "on" })).toEqual({
      ok: false,
      errors: { slug: "taken" },
    });
  });

  it("validasi mengembalikan kode per field, bukan pesan teknis", async () => {
    const res = await saveGame(owner, null, {
      slug: "Bukan Slug!",
      nameId: "",
      categoryId,
      deliveryType: "AUTO",
      status: "ACTIVE",
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.slug).toBe("slug");
      expect(res.errors.nameId).toBe("required");
    }
  });

  it("skema input akun: kunci field kembar ditolak", async () => {
    const field = { key: "userId", labelId: "User ID", type: "number" };
    const res = await saveAccountSchema(owner, null, {
      name: `S-${uid()}`,
      fields: [field, field],
    });
    expect(res).toEqual({ ok: false, errors: { fields: "fieldsUnique" } });
  });

  it("log audit append-only: UPDATE, DELETE, TRUNCATE ditolak oleh DB", async () => {
    const row = await db.auditLog.findFirstOrThrow();
    await expect(
      db.auditLog.update({ where: { id: row.id }, data: { reason: "ubah" } }),
    ).rejects.toThrow();
    await expect(db.auditLog.delete({ where: { id: row.id } })).rejects.toThrow();
    await expect(db.$executeRawUnsafe(`TRUNCATE rd_test."AuditLog"`)).rejects.toThrow(
      /append-only/,
    );
    expect((await db.auditLog.findUniqueOrThrow({ where: { id: row.id } })).reason).toBe(
      row.reason,
    );
  });
});

describe("SKU: harga per tier & guard rugi (D-015)", () => {
  it("mode MARKUP menghitung harga di server (nilai harga dari klien diabaikan)", async () => {
    const game = await makeGame();
    const res = await saveSku(
      owner,
      null,
      skuInput(game.id, { tiers: tiers(["1", "1"], [800, 300]) }),
    );
    if (!res.ok) throw new Error(JSON.stringify(res.errors));
    const prices = await db.skuPrice.findMany({ where: { skuId: res.id } });
    const by = Object.fromEntries(prices.map((p) => [p.tier, p.price]));
    // 21.900 × 8% = 1.752 → 23.652 → 23.700 ; ×3% = 657 → 22.557 → 22.600
    expect(by).toEqual({
      COMMON: 23_700n,
      RESELLER: 22_600n,
    });
    const link = await db.skuSupplier.findFirstOrThrow({ where: { skuId: res.id } });
    expect(link.costPrice).toBe(21_900n);
    expect(link.priority).toBe(1);
  });

  it("promo yang diizinkan di bawah modal tersimpan dan lolos guard saat modal naik (D-056)", async () => {
    const game = await makeGame();
    const res = await saveSku(
      owner,
      null,
      skuInput(game.id, {
        pricingMode: "MANUAL",
        allowBelowCost: "on",
        weeklyLimit: "1",
        tiers: tiers(["20000", "20000"]),
      }),
    );
    if (!res.ok) throw new Error(JSON.stringify(res.errors));
    const off = await db.$transaction((tx) =>
      applyCostChange(tx, owner, res.id, supplierId, 30_000n),
    );
    expect(off).toBe(false);
    expect(await db.sku.findUniqueOrThrow({ where: { id: res.id } })).toMatchObject({
      active: true,
      weeklyLimit: 1,
      allowBelowCost: true,
    });
  });

  it("gambar per nominal tersimpan, tetap ada saat form disimpan ulang, dan bisa dihapus (D-069)", async () => {
    const game = await makeGame();
    const input = skuInput(game.id);
    const res = await saveSku(owner, null, input, { iconKey: "icons/satu.png" });
    if (!res.ok) throw new Error("SKU gagal dibuat");
    const icon = async () =>
      (await db.sku.findUniqueOrThrow({ where: { id: res.id }, select: { iconKey: true } }))
        .iconKey;
    expect(await icon()).toBe("icons/satu.png");
    await saveSku(owner, res.id, input);
    expect(await icon()).toBe("icons/satu.png");
    await saveSku(owner, res.id, input, { iconKey: null });
    expect(await icon()).toBeNull();
  });

  it("MANUAL di bawah modal ditolak per tier dan tidak tersimpan", async () => {
    const game = await makeGame();
    const input = skuInput(game.id, {
      pricingMode: "MANUAL",
      tiers: tiers(["25.000", "21.000"]),
    });
    const res = await saveSku(owner, null, input);
    expect(res).toEqual({ ok: false, errors: { "tiers.1.price": "belowCost" } });
    expect(await db.sku.count({ where: { code: input.code } })).toBe(0);
  });

  it("tier lebih tinggi tidak boleh lebih mahal", async () => {
    const game = await makeGame();
    const res = await saveSku(
      owner,
      null,
      skuInput(game.id, { pricingMode: "MANUAL", tiers: tiers(["25.000", "26.000"]) }),
    );
    expect(res).toEqual({ ok: false, errors: { "tiers.1.price": "tierOrder" } });
  });

  it("grup milik game lain ditolak", async () => {
    const a = await makeGame();
    const b = await makeGame();
    const group = await saveSkuGroup(owner, null, { gameId: b.id, nameId: "Diamond" });
    if (!group.ok) throw new Error("gagal");
    const res = await saveSku(owner, null, skuInput(a.id, { groupId: group.id }));
    expect(res).toEqual({ ok: false, errors: { groupId: "groupGame" } });
  });

  it("modal naik di atas harga → SKU nonaktif otomatis (LOSS_GUARD) + audit; aktifkan massal dilewati", async () => {
    const game = await makeGame();
    const res = await saveSku(owner, null, skuInput(game.id));
    if (!res.ok) throw new Error("gagal");

    const deactivated = await db.$transaction((tx) =>
      applyCostChange(tx, owner, res.id, supplierId, 23_000n),
    );
    expect(deactivated).toBe(true);
    const sku = await db.sku.findUniqueOrThrow({ where: { id: res.id } });
    expect(sku.active).toBe(false);
    expect(sku.inactiveReason).toBe(LOSS_GUARD);

    const audit = await recordHistory(owner, "Sku", res.id);
    expect(audit.map((a) => a.action)).toEqual(
      expect.arrayContaining(["costChange", "deactivate"]),
    );

    expect(await setSkusActive(owner, [res.id], true)).toBe(0);
    expect((await db.sku.findUniqueOrThrow({ where: { id: res.id } })).active).toBe(false);
  });

  it("modal naik tapi masih di bawah harga → tetap aktif", async () => {
    const game = await makeGame();
    const res = await saveSku(owner, null, skuInput(game.id));
    if (!res.ok) throw new Error("gagal");
    const deactivated = await db.$transaction((tx) =>
      applyCostChange(tx, owner, res.id, supplierId, 22_000n),
    );
    expect(deactivated).toBe(false);
    expect((await db.sku.findUniqueOrThrow({ where: { id: res.id } })).active).toBe(true);
  });
});

describe("storefront membaca DB (AC Batch 02)", () => {
  it("game + SKU baru langsung tampil; draft & game tanpa SKU aktif tidak", async () => {
    const live = await makeGame("ACTIVE");
    const res = await saveSku(owner, null, skuInput(live.id, { bestSeller: "on" }));
    if (!res.ok) throw new Error("gagal");
    const draft = await makeGame("DRAFT");
    await saveSku(owner, null, skuInput(draft.id));
    const empty = await makeGame("ACTIVE");

    const home = await getHomeData();
    const slugs = home.products.map((p) => p.slug);
    expect(slugs).toContain(live.slug);
    expect(slugs).not.toContain(draft.slug);
    expect(slugs).not.toContain(empty.slug);
    expect(home.hot.map((h) => h.slug)).toContain(live.slug);
  });

  it("varian region tampil satu kartu, nominal urut termurah (D-062, D-063)", async () => {
    const tag = `rg${uid()}`;
    const mk = async (region: string, nameId: string) => {
      const res = await saveGame(owner, null, {
        slug: `${tag}-${region.toLowerCase()}`,
        nameId,
        categoryId,
        deliveryType: "AUTO",
        status: "ACTIVE",
        region,
        regionGroup: tag,
      });
      if (!res.ok) throw new Error(JSON.stringify(res.errors));
      await saveSku(owner, null, skuInput(res.id, { costPrice: "50.000", nameId: "Mahal" }));
      await saveSku(owner, null, skuInput(res.id, { costPrice: "10.000", nameId: "Murah" }));
    };
    await mk("MY", `${tag} Malaysia`);
    await mk("ID", `${tag} Utama`);

    const cards = (await getHomeData()).products.filter((p) => p.slug.startsWith(tag));
    expect(cards.map((p) => [p.slug, p.regionCount])).toEqual([[`${tag}-id`, 2]]);

    const found = await searchStoreGames({ q: tag });
    expect(found.items.map((p) => p.slug)).toEqual([`${tag}-id`]);
    const exact = await searchStoreGames({ q: `${tag} malaysia` });
    expect(exact.items[0]!.slug).toBe(`${tag}-my`);

    const product = (await getProduct(`${tag}-id`, "COMMON"))!;
    expect(product.regions).toHaveLength(2);
    expect(product.groups[0]!.items.map((i) => i.name.id)).toEqual(["Murah", "Mahal"]);
    const related = await getRelatedProducts(
      product.slug,
      product.category,
      product.regionGroup,
      "id",
      500,
    );
    expect(related.some((p) => p.slug.startsWith(tag))).toBe(false);
  });

  it("banner hanya tampil bila ACTIVE dan dalam periode tayang", async () => {
    const now = new Date();
    const hour = 3_600_000;
    const mk = (titleId: string, extra: Record<string, unknown>) =>
      saveBanner(owner, null, { titleId, href: "/", status: "ACTIVE", ...extra });
    await mk("Sedang tayang", {
      startsAt: new Date(now.getTime() - hour).toISOString(),
      endsAt: new Date(now.getTime() + hour).toISOString(),
    });
    await mk("Belum mulai", { startsAt: new Date(now.getTime() + hour).toISOString() });
    await mk("Sudah selesai", { endsAt: new Date(now.getTime() - hour).toISOString() });
    await saveBanner(owner, null, { titleId: "Draft", href: "/", status: "DRAFT" });

    const titles = (await getHomeData(now)).banners.map((b) => b.title.id[0]);
    expect(titles).toContain("Sedang tayang");
    expect(titles).not.toContain("Belum mulai");
    expect(titles).not.toContain("Sudah selesai");
    expect(titles).not.toContain("Draft");
  });
});
