import type { ComboOption } from "@/components/cms/combobox";
import type { ItemIconSpec } from "@/lib/item-icons";
import { DEFAULT_MARKUP_BP, TIERS, type Tier } from "@/server/catalog/pricing";

/** Tipe & nilai awal SKU — modul biasa (bukan klien) agar bisa dipakai halaman server. */
export type TierValues = { tier: Tier; price: bigint; markupBp: number; markupFlat: bigint };

export type SkuValues = {
  code: string;
  gameId: string;
  groupId: string | null;
  nameId: string;
  nameEn: string;
  /** Gambar khusus nominal ini; kosong = memakai gambar grup. */
  iconImageUrl?: string;
  baseQty: number;
  bonusQty: number;
  deliveryType: "AUTO" | "MANUAL";
  bestSeller: boolean;
  tagId: string;
  tagEn: string;
  active: boolean;
  weeklyLimit: number;
  allowBelowCost: boolean;
  pricingMode: "MANUAL" | "MARKUP";
  roundTo: number;
  sortOrder: number;
  supplierId: string | null;
  supplierCode: string;
  costPrice: bigint | null;
  tiers: TierValues[];
};

export type SkuOptions = {
  games: ComboOption[];
  groups: (ComboOption & { gameId: string; icon: ItemIconSpec })[];
  suppliers: ComboOption[];
};

export function emptySku(gameId = ""): SkuValues {
  return {
    code: "",
    gameId,
    groupId: null,
    nameId: "",
    nameEn: "",
    baseQty: 0,
    bonusQty: 0,
    deliveryType: "AUTO",
    bestSeller: false,
    tagId: "",
    tagEn: "",
    active: true,
    weeklyLimit: 0,
    allowBelowCost: false,
    pricingMode: "MARKUP",
    roundTo: 100,
    sortOrder: 0,
    supplierId: null,
    supplierCode: "",
    costPrice: null,
    tiers: TIERS.map((tier) => ({
      tier,
      price: 0n,
      markupBp: DEFAULT_MARKUP_BP[tier],
      markupFlat: 0n,
    })),
  };
}
