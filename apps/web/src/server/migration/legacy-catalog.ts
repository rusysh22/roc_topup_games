import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { LegacyRow, LegacyTables } from "@/lib/migration/legacy-dump";
import {
  cleanName,
  htmlToText,
  LOGIN_JENIS,
  mapForm,
  mapSku,
  slugify,
  text,
  type LegacyForm,
  type MappedSku,
} from "@/lib/migration/legacy-map";

import { TIERS } from "../catalog/pricing";
import { db } from "../db";

/**
 * Migrasi katalog MapleCGG (D-049, D-050). ID deterministik (`legacy_game_3`) → menjalankan ulang
 * hanya menambah yang belum ada dan tidak menimpa perubahan admin di CMS.
 *
 * - Kategori aktif masuk sebagai DRAF agar ditinjau dulu; yang nonaktif masuk sebagai ARSIP,
 *   hanya untuk riwayat pesanan.
 * - Game login tetap dijual: tanpa isian akun, antrean manual, data login lewat WhatsApp (D-055).
 * - Supplier lama dicatat nonaktif: harga modal terbawa, tetapi tidak ada order yang dikirim ke sana.
 */
export const gameKey = (id: string) => `legacy_game_${id}`;
export const skuKey = (id: string) => `legacy_sku_${id}`;
/** SKU penampung untuk pesanan yang produk lamanya sudah dihapus. */
export const archiveSkuKey = (gameId: string) => `legacy_sku_arsip_${gameId}`;

export type CatalogPlan = {
  categories: { id: string; slug: string; nameId: string; active: boolean; sortOrder: number }[];
  schemas: { id: string; name: string; fields: LegacyForm["fields"] }[];
  games: (Omit<Prisma.GameCreateManyInput, "slug" | "categoryId"> & {
    id: string;
    slug: string;
    legacyJenis: string;
  })[];
  groups: { id: string; gameId: string; nameId: string; sortOrder: number }[];
  suppliers: { id: string; code: string; name: string }[];
  skus: {
    data: Prisma.SkuCreateManyInput & { id: string };
    mapped: MappedSku;
    supplier: { id: string; code: string } | null;
  }[];
  /** Formulir per kategori lama, dipakai menyaring data akun pesanan. */
  forms: Map<string, LegacyForm | null>;
  problems: { sku: string; problem: MappedSku["problem"] }[];
};

const by = (rows: readonly LegacyRow[]) => new Map(rows.map((r) => [text(r.id), r]));

export function planCatalog(t: LegacyTables): CatalogPlan {
  const jenis = by(t.jenis!);
  const forms = new Map([...by(t.tipe_form!)].map(([id, r]) => [id, mapForm(r.fields)]));
  const kategori = by(t.kategori!);
  const sections = by(t.jenis_layanan!);
  const providers = by(t.provider!);

  // Kategori yang sudah dihapus tetapi masih dirujuk pesanan.
  const missing = new Map<string, string>();
  for (const o of t.pesanan!) {
    const id = text(o.id_kategori);
    if (id !== "0" && !kategori.has(id) && !missing.has(id))
      missing.set(id, cleanName(o.nama_kategori));
  }

  const plan: CatalogPlan = {
    categories: [...jenis].map(([id, r]) => ({
      id: `legacy_cat_${id}`,
      slug: slugify(cleanName(r.nama)) || `kategori-${id}`,
      nameId: cleanName(r.nama).slice(0, 60),
      active: text(r.status) === "1",
      sortOrder: Number(id) * 10,
    })),
    schemas: [],
    games: [],
    groups: [],
    suppliers: [...providers].map(([id, r]) => ({
      id: `legacy_supplier_${id}`,
      code: `LAMA-${id}`,
      name: `${cleanName(r.nama).slice(0, 60)} (situs lama)`,
    })),
    skus: [],
    forms: new Map(),
    problems: [],
  };

  const usedForms = new Set<string>();
  const loginGames = new Set<string>();
  const slugs = new Set<string>();
  const addGame = (id: string, name: string, row: LegacyRow | null) => {
    const jenisId = row ? text(row.id_jenis) : "";
    const login = jenisId === LOGIN_JENIS || /^login\b|\blogin$/i.test(name);
    const formId = text(row?.tipe_form);
    const form = login ? null : (forms.get(formId) ?? null);
    plan.forms.set(id, form);
    const usable = form !== null && !form.credential;
    if (usable) usedForms.add(formId);
    let slug = slugify(name) || `game-${id}`;
    if (slugs.has(slug)) slug = `${slug}-${id}`;
    slugs.add(slug);
    const viaWhatsapp = login || Boolean(form?.credential);
    if (viaWhatsapp) loginGames.add(id);
    const manual = viaWhatsapp || /manual/i.test(text(row?.sub_nama));
    plan.games.push({
      id: gameKey(id),
      slug,
      nameId: name.slice(0, 80),
      legacyJenis: jenis.has(jenisId) ? jenisId : "1",
      accountSchemaId: usable ? `legacy_schema_${formId}` : null,
      deliveryType: manual ? "MANUAL" : "AUTO",
      loginViaWhatsapp: viaWhatsapp,
      initials: name
        .split(" ")
        .map((w) => w[0] ?? "")
        .join("")
        .slice(0, 2)
        .toUpperCase(),
      howToId: htmlToText(row?.detail).slice(0, 5000),
      status: text(row?.status) === "1" ? "DRAFT" : "ARCHIVED",
      sortOrder: Number(id) * 10,
    });
    plan.skus.push({
      data: {
        id: archiveSkuKey(id),
        code: `MCGG-ARSIP-${id}`,
        gameId: gameKey(id),
        nameId: "Produk lama (arsip)",
        nameEn: "Former product (archived)",
        active: false,
        sortOrder: 9999,
      },
      mapped: mapSku({}),
      supplier: null,
    });
  };
  for (const [id, r] of kategori) addGame(id, cleanName(r.nama), r);
  for (const [id, name] of missing) addGame(id, name, null);

  plan.schemas = [...usedForms].map((id) => ({
    id: `legacy_schema_${id}`,
    name: `Maple ${id} – ${cleanName(by(t.tipe_form!).get(id)!.nama)}`.slice(0, 60),
    fields: forms.get(id)!.fields,
  }));

  const groups = new Set<string>();
  for (const [i, r] of t.layanan!.entries()) {
    const id = text(r.id);
    const gameId = text(r.id_kategori);
    if (!kategori.has(gameId)) continue;
    const mapped = mapSku(r);
    if (text(r.status) === "1" && mapped.problem)
      plan.problems.push({ sku: `MCGG-${id}`, problem: mapped.problem });
    const sectionId = text(r.id_jenis_layanan) || "0";
    const groupId = `legacy_group_${gameId}_${sectionId}`;
    if (!groups.has(groupId)) {
      groups.add(groupId);
      plan.groups.push({
        id: groupId,
        gameId: gameKey(gameId),
        nameId: cleanName(sections.get(sectionId)?.nama).slice(0, 60) || "Top Up",
        sortOrder: Number(sectionId) * 10,
      });
    }
    const providerId = text(r.id_provider);
    plan.skus.push({
      data: {
        id: skuKey(id),
        code: `MCGG-${id}`,
        gameId: gameKey(gameId),
        groupId,
        nameId: cleanName(r.nama).slice(0, 120) || `Produk ${id}`,
        deliveryType: providerId === "1" || loginGames.has(gameId) ? "MANUAL" : "AUTO",
        active: mapped.active,
        weeklyLimit: mapped.weeklyLimit,
        allowBelowCost: mapped.weeklyLimit > 0,
        inactiveReason: mapped.problem === "BELOW_COST" ? "LOSS_GUARD" : "",
        pricingMode: "MANUAL",
        roundTo: 1,
        sortOrder: i,
      },
      mapped,
      supplier: providers.has(providerId)
        ? { id: `legacy_supplier_${providerId}`, code: text(r.id_oid).slice(0, 100) }
        : null,
    });
  }
  return plan;
}

export async function chunked<T>(
  rows: readonly T[],
  size: number,
  run: (part: T[]) => Promise<unknown>,
): Promise<void> {
  for (let i = 0; i < rows.length; i += size) await run(rows.slice(i, i + size));
}

export async function importCatalog(plan: CatalogPlan): Promise<{ games: number; skus: number }> {
  // Slug yang sudah dipakai kategori/game bukan hasil migrasi tidak ditimpa.
  const categoryIds = new Map<string, string>();
  for (const c of plan.categories) {
    const row = await db.category.upsert({
      where: { slug: c.slug },
      create: c,
      update: {},
      select: { id: true },
    });
    categoryIds.set(c.id, row.id);
  }
  const taken = new Set(
    (
      await db.game.findMany({
        where: { NOT: { id: { startsWith: "legacy_game_" } } },
        select: { slug: true },
      })
    ).map((g) => g.slug),
  );

  await db.accountSchema.createMany({ data: plan.schemas, skipDuplicates: true });
  await db.supplier.createMany({
    data: plan.suppliers.map((s) => ({ ...s, adapter: "LEGACY", active: false })),
    skipDuplicates: true,
  });
  const games = await db.game.createMany({
    data: plan.games.map(({ legacyJenis, ...g }) => ({
      ...g,
      slug: taken.has(g.slug) ? `${g.slug}-maple` : g.slug,
      categoryId: categoryIds.get(`legacy_cat_${legacyJenis}`)!,
    })),
    skipDuplicates: true,
  });
  await db.skuGroup.createMany({ data: plan.groups, skipDuplicates: true });

  let skus = 0;
  await chunked(plan.skus, 500, async (part) => {
    skus += (await db.sku.createMany({ data: part.map((s) => s.data), skipDuplicates: true }))
      .count;
    await db.skuPrice.createMany({
      data: part
        .filter((s) => s.mapped.problem !== "PRICE")
        .flatMap((s) =>
          TIERS.map((tier) => ({ skuId: s.data.id, tier, price: s.mapped.prices[tier] })),
        ),
      skipDuplicates: true,
    });
    await db.skuSupplier.createMany({
      data: part.flatMap((s) =>
        s.supplier && s.mapped.cost > 0n
          ? [
              {
                skuId: s.data.id,
                supplierId: s.supplier.id,
                supplierCode: s.supplier.code,
                costPrice: s.mapped.cost,
              },
            ]
          : [],
      ),
      skipDuplicates: true,
    });
  });
  return { games: games.count, skus };
}
