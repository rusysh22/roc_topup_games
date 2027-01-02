import "server-only";

import type { Actor } from "../audit";
import { writeAudit } from "../audit";
import { LOSS_GUARD } from "../catalog/skus";
import { lossTiers, resolveTierPrices, TIERS, type Tier } from "../catalog/pricing";
import { ensureAdminAlert } from "../alerts";
import { db } from "../db";

import { getSupplierAdapter } from "./registry";
import type { SupplierProduct } from "./types";

const SYSTEM_ACTOR: Actor = { id: "system:sync-prices", name: "job:sync-prices", role: "OWNER" };

export type SyncSupplierResult = {
  suppliersChecked: number;
  skusUpdated: number;
  deactivatedByLossGuard: number;
  lowBalanceAlerts: number;
  /** Supplier yang saldo/produknya gagal diambil; datanya tidak diubah. */
  suppliersFailed: number;
};

/**
 * Sinkron harga modal & saldo supplier berkala (10 §2.4) + tombol manual CMS:
 * - Ambil saldo via `adapter.getBalance()` → update DB + buat/selesaikan `AdminAlert` saldo rendah.
 * - Ambil produk via `adapter.listProducts()` → update `SkuSupplier.costPrice` & catat `CostChangeLog`.
 * - SKU mode `MARKUP` menghitung ulang harga tier; mode `MANUAL` yang modal barunya > harga jual
 *   dinonaktifkan dengan alasan `LOSS_GUARD` + `AdminAlert`.
 */
export async function syncAllSupplierPrices(
  opts: { supplierId?: string; actor?: Actor; now?: Date } = {},
): Promise<SyncSupplierResult> {
  const actor = opts.actor ?? SYSTEM_ACTOR;
  const now = opts.now ?? new Date();

  const suppliers = await db.supplier.findMany({
    where: {
      active: true,
      ...(opts.supplierId && { id: opts.supplierId }),
    },
    orderBy: { code: "asc" },
  });

  let suppliersChecked = 0;
  let skusUpdated = 0;
  let deactivatedByLossGuard = 0;
  let lowBalanceAlerts = 0;
  let suppliersFailed = 0;

  for (const sup of suppliers) {
    const adapter = getSupplierAdapter(sup.adapter);
    if (!adapter) continue;
    suppliersChecked += 1;

    const mapped = await db.skuSupplier.findMany({
      where: { supplierId: sup.id, active: true },
      select: { supplierCode: true },
    });
    let balance: bigint;
    let products: SupplierProduct[];
    try {
      [balance, products] = await Promise.all([
        adapter.getBalance(),
        adapter.listProducts(mapped.map((m) => m.supplierCode)),
      ]);
    } catch (err) {
      // Satu supplier bermasalah tidak boleh menghentikan sinkron supplier lain.
      suppliersFailed += 1;
      await db.$transaction((tx) =>
        ensureAdminAlert(tx, {
          type: "SUPPLIER_SYNC_FAILED",
          severity: "WARNING",
          entity: "Supplier",
          entityId: sup.id,
          title: `Sinkron supplier ${sup.name} gagal`,
          message: err instanceof Error ? err.message.slice(0, 200) : "Supplier tidak merespons.",
        }),
      );
      continue;
    }

    await db.$transaction(async (tx) => {
      await tx.adminAlert.updateMany({
        where: {
          type: "SUPPLIER_SYNC_FAILED",
          entity: "Supplier",
          entityId: sup.id,
          resolvedAt: null,
        },
        data: { resolvedAt: now },
      });
      await tx.supplier.update({
        where: { id: sup.id },
        data: { balance },
      });
      if (sup.lowBalanceThreshold > 0n && balance <= sup.lowBalanceThreshold) {
        lowBalanceAlerts += 1;
        await ensureAdminAlert(tx, {
          type: "LOW_BALANCE",
          severity: balance === 0n ? "CRITICAL" : "WARNING",
          entity: "Supplier",
          entityId: sup.id,
          title: `Saldo supplier ${sup.name} rendah`,
          message: `Saldo saat ini Rp ${balance.toString()} (ambang Rp ${sup.lowBalanceThreshold.toString()}).`,
        });
      } else if (balance > sup.lowBalanceThreshold) {
        await tx.adminAlert.updateMany({
          where: {
            entity: "Supplier",
            entityId: sup.id,
            type: { in: ["LOW_BALANCE", "OUT_OF_BALANCE"] },
            resolvedAt: null,
          },
          data: { resolvedAt: now },
        });
      }
    });

    const byCode = new Map(products.map((p) => [p.supplierCode.toLowerCase(), p]));
    const links = await db.skuSupplier.findMany({
      where: { supplierId: sup.id, active: true },
      include: {
        sku: {
          include: {
            prices: true,
            suppliers: { where: { active: true }, orderBy: { priority: "asc" } },
          },
        },
      },
    });

    for (const link of links) {
      const remote = byCode.get(link.supplierCode.toLowerCase());
      if (!remote) {
        await db.skuSupplier.update({
          where: { skuId_supplierId: { skuId: link.skuId, supplierId: sup.id } },
          data: { syncedAt: now },
        });
        continue;
      }

      if (remote.costPrice === link.costPrice) {
        await db.skuSupplier.update({
          where: { skuId_supplierId: { skuId: link.skuId, supplierId: sup.id } },
          data: { syncedAt: now },
        });
        continue;
      }

      skusUpdated += 1;
      const deactivated = await db.$transaction(async (tx) => {
        await tx.skuSupplier.update({
          where: { skuId_supplierId: { skuId: link.skuId, supplierId: sup.id } },
          data: { costPrice: remote.costPrice, syncedAt: now },
        });

        const primary = link.sku.suppliers[0];
        const isPrimary = primary?.supplierId === sup.id;

        const currentPrices = Object.fromEntries(
          link.sku.prices.map((p) => [p.tier, p.price]),
        ) as Record<Tier, bigint>;

        let finalPrices = currentPrices;

        if (
          isPrimary &&
          link.sku.pricingMode === "MARKUP" &&
          link.sku.prices.length === TIERS.length
        ) {
          const updated = resolveTierPrices({
            mode: "MARKUP",
            cost: remote.costPrice,
            roundTo: link.sku.roundTo,
            tiers: TIERS.map((tier) => {
              const p = link.sku.prices.find((r) => r.tier === tier);
              return {
                tier,
                price: p?.price ?? 0n,
                markupBp: p?.markupBp ?? 0,
                markupFlat: p?.markupFlat ?? 0n,
              };
            }),
          });
          finalPrices = updated;
          for (const tier of TIERS) {
            await tx.skuPrice.update({
              where: { skuId_tier: { skuId: link.skuId, tier } },
              data: { price: updated[tier] },
            });
          }
        }

        const loss =
          isPrimary && !link.sku.allowBelowCost && Object.keys(finalPrices).length === TIERS.length
            ? lossTiers(finalPrices, remote.costPrice)
            : [];
        const lossTriggered = loss.length > 0 && link.sku.active;

        await tx.costChangeLog.create({
          data: {
            skuId: link.skuId,
            supplierId: sup.id,
            oldCost: link.costPrice,
            newCost: remote.costPrice,
            deactivatedByLossGuard: lossTriggered,
          },
        });

        await writeAudit(tx, actor, {
          action: "costChange",
          entity: "Sku",
          entityId: link.skuId,
          before: { supplierId: sup.id, costPrice: link.costPrice },
          after: { supplierId: sup.id, costPrice: remote.costPrice, lossTiers: loss },
        });

        if (lossTriggered) {
          await tx.sku.update({
            where: { id: link.skuId },
            data: { active: false, inactiveReason: LOSS_GUARD },
          });
          await writeAudit(tx, actor, {
            action: "deactivate",
            entity: "Sku",
            entityId: link.skuId,
            before: { active: true },
            after: { active: false, inactiveReason: LOSS_GUARD },
            reason: LOSS_GUARD,
          });
          await ensureAdminAlert(tx, {
            type: "LOSS_GUARD",
            severity: "CRITICAL",
            entity: "Sku",
            entityId: link.skuId,
            title: `SKU ${link.sku.code} dinonaktifkan (Guard Rugi)`,
            message: `Modal baru Rp ${remote.costPrice.toString()} melebihi harga tier (${loss.join(", ")}).`,
          });
          return true;
        }
        return false;
      });

      if (deactivated) deactivatedByLossGuard += 1;
    }
  }

  return {
    suppliersChecked,
    skusUpdated,
    deactivatedByLossGuard,
    lowBalanceAlerts,
    suppliersFailed,
  };
}
