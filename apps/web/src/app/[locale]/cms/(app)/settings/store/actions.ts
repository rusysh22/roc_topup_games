"use server";

import { revalidatePath } from "next/cache";

import type { FormState } from "@/components/cms/form-state";
import { fail, safeLocale } from "@/server/cms-actions";
import { actionActor } from "@/server/cms-auth";
import { ForbiddenError } from "@/server/policy";
import { pctToBp } from "@/lib/percent";
import { isStoreEffect } from "@/lib/store-effects";
import { isStoreFont } from "@/lib/store-fonts";
import { updateBatch07Settings } from "@/server/settings";

export async function saveStoreSettingsAction(
  locale: string,
  _state: FormState,
  fd: FormData,
): Promise<FormState> {
  const actor = await actionActor();
  if (!actor) return fail({ _form: "forbidden" });

  const resellerMode = fd.get("resellerMode") === "MANUAL" ? "MANUAL" : "FEE";
  const rawFee = String(fd.get("resellerActivationFee") ?? "100000").replace(/[.,\s]/g, "");
  const rawThreshold = String(fd.get("csRefundThreshold") ?? "100000").replace(/[.,\s]/g, "");
  const rawMaxPct = String(fd.get("pointsRedeemMaxPct") ?? "").trim();
  const maxBp = rawMaxPct ? pctToBp(rawMaxPct) : null;
  const rawFraudThresh = String(fd.get("fraudNewAccountThreshold") ?? "1000000").replace(
    /[.,\s]/g,
    "",
  );
  const rawTrustMin = Number(
    String(fd.get("homeTrustMinTransactions") ?? "5").replace(/[.,\s]/g, ""),
  );
  const autoRefundFailed = fd.get("autoRefundFailed") === "on";
  const pointsEarnEnabled = fd.get("pointsEarnEnabled") === "on";
  const rawEffect = fd.get("storeEffect");
  const storeEffect = isStoreEffect(rawEffect) ? rawEffect : "none";
  const storeEffectUntil = String(fd.get("storeEffectUntil") ?? "").trim();
  const storeFont = fd.get("storeFont");
  if (!isStoreFont(storeFont)) return fail({ storeFont: "range" });
  if (storeEffectUntil && !/^\d{4}-\d{2}-\d{2}$/.test(storeEffectUntil)) {
    return fail({ storeEffectUntil: "range" });
  }

  if (!/^\d{1,12}$/.test(rawFee)) return fail({ resellerActivationFee: "money" });
  if (!/^\d{1,12}$/.test(rawThreshold)) return fail({ csRefundThreshold: "money" });
  if (maxBp === null || maxBp < 0 || maxBp > 10_000) {
    return fail({ pointsRedeemMaxPct: "range" });
  }
  if (!/^\d{1,12}$/.test(rawFraudThresh)) return fail({ fraudNewAccountThreshold: "money" });
  if (!Number.isInteger(rawTrustMin) || rawTrustMin < 1 || rawTrustMin > 100_000) {
    return fail({ homeTrustMinTransactions: "range" });
  }

  try {
    await updateBatch07Settings(actor, {
      resellerMode,
      resellerActivationFee: BigInt(rawFee),
      csRefundThreshold: BigInt(rawThreshold),
      autoRefundFailed,
      pointsEarnEnabled,
      pointsRedeemMaxBp: maxBp,
      fraudNewAccountThreshold: BigInt(rawFraudThresh),
      homeTrustMinTransactions: rawTrustMin,
      storeEffect,
      storeEffectUntil,
      storeFont,
    });
    const loc = safeLocale(locale);
    revalidatePath(`/${loc}/cms/settings/store`, "page");
    revalidatePath(`/${loc}/account/reseller`, "page");
    // Font & efek dipasang di layout: semua bahasa ikut diperbarui.
    revalidatePath("/", "layout");
    return { status: "saved", errors: {}, at: Date.now() };
  } catch (err) {
    if (err instanceof ForbiddenError) return fail({ _form: "forbidden" });
    return fail({ _form: "failed" });
  }
}
