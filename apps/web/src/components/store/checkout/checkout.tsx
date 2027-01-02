"use client";

import { Coins, CreditCard, Mail, MessageCircle, TicketPercent, UserRound } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { buttonClasses } from "@/components/ui/button";
import { InfoTip } from "@/components/ui/info-tip";
import { PhoneField } from "@/components/ui/phone-field";
import { TextField } from "@/components/ui/text-field";
import { smartPhoneInput } from "@/lib/phone-input";
import { Turnstile } from "@/components/ui/turnstile";
import { createTranslator, type Locale } from "@/i18n";
import {
  countryCodeOf,
  isValidEmail,
  normalizePhoneIntl,
  validateAccount,
} from "@/lib/checkout/account";
import {
  maxRedeemablePoints,
  PAYMENT_GROUPS,
  pointDiscountAmount,
  pointsForNet,
  quoteMethods,
  type PaymentGroup,
  type PayMethod,
} from "@/lib/checkout/totals";
import { cx } from "@/lib/cx";
import { formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import type { CheckoutItem, ProductDetail } from "@/server/catalog/product";

import { AccountStep, needsManualConfirm, type IdCheck } from "./account-step";
import { ConfirmDialog, type SubmitState } from "./confirm-dialog";
import { SHOW_TERMS_EVENT } from "./info-tabs";
import { ItemIcon } from "../item-icon";
import { PayLogo } from "../pay-logo";
import { ItemGrid } from "./item-grid";
import { MobileBar } from "./mobile-bar";
import { OrderSummary, type MissingStep } from "./order-summary";
import { PaymentGroups } from "./payment-groups";
import { PromoChips } from "./promo-chips";
import { SavedIdPicker, SaveIdOption, type SavedOption } from "./saved-ids";
import { NoticeQueue } from "./category-notice";
import { Step } from "./step";
import { contentLocale } from "@/i18n/config";
import type { Tier } from "@/server/catalog/pricing";

export type PublicPromoChip = {
  code: string;
  description: { id: string; en: string };
};

/** Pembeli yang masuk (CHK-04/16). `null` = tamu: checkout tidak berubah. */
export type CheckoutViewer = {
  /** WhatsApp dari profil, format tampil (+62…), atau "" bila belum diisi. */
  whatsapp: string;
  email: string;
  emailVerified?: boolean;
  tier?: Tier;
  balance?: string;
  availablePoints?: number;
  /** Sudah punya PIN transaksi (bayar saldo wajib PIN, D-039). */
  hasPin?: boolean;
  /** ID tersimpan untuk game ini; `values` hanya berisi kunci field produk. */
  saved: SavedOption[];
  canSaveMore: boolean;
  maxSaved: number;
};

/**
 * Pulau checkout (02 §6.3): langkah 1–5 + ringkasan sticky (desktop) / bar + sheet (mobile)
 * + dialog konfirmasi. Total dihitung `lib/checkout/totals` (bigint, rumus yang sama dengan
 * server Batch 05). Belum ada order: "Bayar" → POST /api/orders → 501 NOT_IMPLEMENTED (jujur).
 *
 * Hasil cek ID & konfirmasi manual terikat ke data akun PERSIS (`accountKey`): mengubah ID
 * membatalkan keduanya, jadi nickname ID lama tidak pernah ikut ke pesanan.
 */

const STEP = {
  account: "step-account",
  item: "step-item",
  payment: "step-payment",
  promo: "step-promo",
  contact: "step-contact",
} as const;

function newKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** Lebar tempat ringkasan berupa bar + sheet (sama dengan `max-[960px]` di bawah). */
function isCompactCheckout() {
  return window.matchMedia("(max-width: 960px)").matches;
}

function isTyping() {
  const el = document.activeElement;
  return el instanceof HTMLInputElement && !["radio", "checkbox", "button"].includes(el.type);
}

function scrollToStep(id: string) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
}

export function Checkout({
  product,
  methods,
  locale,
  viewer = null,
  initialSavedId,
  publicPromos = [],
  initialPromo,
  pointsConfig = { maxBp: 5000, valueIdr: 1, earnBp: 0 },
  children,
}: {
  product: ProductDetail;
  methods: PayMethod[];
  locale: Locale;
  viewer?: CheckoutViewer | null;
  /** `?id=` dari Akun › ID game → field akun langsung terisi ID itu. */
  initialSavedId?: string;
  publicPromos?: PublicPromoChip[];
  /** `?promo=` dari kartu promo beranda → kode terisi & otomatis dipasang saat nominal dipilih. */
  initialPromo?: string;
  /** `earnBp` = poin yang didapat (basis poin dari harga bersih); 0 = tidak ada. */
  pointsConfig?: { maxBp: number; valueIdr: number; earnBp: number };
  /** Tab info produk, dirender di bawah langkah (kolom kiri). */
  children?: ReactNode;
}) {
  const router = useRouter();
  const t = createTranslator(locale);

  // ---------------------------------------------------------------- langkah 1: akun
  const [values, setValues] = useState<Record<string, string>>(
    () => viewer?.saved.find((s) => s.id === initialSavedId)?.values ?? {},
  );
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [checkState, setCheckState] = useState<{ key: string; result: IdCheck } | null>(null);
  const [confirmedKey, setConfirmedKey] = useState<string | null>(null);

  const validation = useMemo(
    () => validateAccount(product.fields, values),
    [product.fields, values],
  );
  const accountKey =
    product.fields.length > 0 && validation.ok
      ? JSON.stringify(product.fields.map((f) => validation.values[f.key]))
      : null;
  const check: IdCheck =
    product.idCheck && accountKey !== null && checkState?.key === accountKey
      ? checkState.result
      : { status: "idle" };
  const manual = needsManualConfirm(product.idCheck, check);
  const manualConfirm = accountKey !== null && confirmedKey === accountKey;

  // CHK-03: cek ID otomatis 600ms setelah semua field valid; ketikan baru membatalkan yang lama.
  useEffect(() => {
    if (!product.idCheck || accountKey === null) return;
    const key = accountKey;
    const account = validation.values;
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      setCheckState({ key, result: { status: "checking" } });
      let result: IdCheck;
      try {
        const res = await fetch("/api/account-check", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ game: product.slug, account }),
          signal: ctrl.signal,
        });
        const data = (await res.json()) as {
          status?: string;
          nickname?: string;
          sandbox?: boolean;
        };
        if (data.status === "FOUND")
          result = {
            status: "FOUND",
            nickname: data.nickname ?? "",
            sandbox: Boolean(data.sandbox),
          };
        else if (
          data.status === "NOT_FOUND" ||
          data.status === "UNSUPPORTED" ||
          data.status === "RATE_LIMITED"
        )
          result = { status: data.status };
        else result = { status: "UNAVAILABLE" };
      } catch {
        if (ctrl.signal.aborted) return;
        result = { status: "UNAVAILABLE" };
      }
      setCheckState({ key, result });
    }, 600);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
    // `validation.values` berubah bersama `accountKey`; key sudah mewakili isinya.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountKey, product.idCheck, product.slug]);

  const accountDone =
    product.fields.length === 0 ||
    (validation.ok && (check.status === "FOUND" || (manual && manualConfirm)));

  // ---------------------------------------------------------------- langkah 2: nominal
  // ID tersimpan yang sama persis dengan isian sekarang (dipilih atau diketik ulang).
  const matchedSaved =
    viewer?.saved.find((s) =>
      product.fields.every((f) => (s.values[f.key] ?? "") === (values[f.key] ?? "")),
    ) ?? null;
  const [saveId, setSaveId] = useState(false);
  const willSaveId = viewer !== null && saveId && matchedSaved === null && validation.ok;

  function pickSaved(id: string) {
    const picked = viewer?.saved.find((s) => s.id === id);
    setValues(picked ? { ...picked.values } : {});
    setTouched(picked ? Object.fromEntries(product.fields.map((f) => [f.key, true])) : {});
  }

  const [groupId, setGroupId] = useState(product.groups[0]?.id ?? "");
  const [itemId, setItemId] = useState<string | null>(null);
  const item: CheckoutItem | null = useMemo(() => {
    for (const g of product.groups) for (const i of g.items) if (i.id === itemId) return i;
    return null;
  }, [product.groups, itemId]);
  const subtotal = item ? item.price : null;
  // Batas beli mingguan dihitung per akun (D-056): tamu harus masuk dulu.
  const itemNeedsSignIn = item !== null && item.weeklyLimit > 0 && viewer === null;
  const itemDone = item !== null && !itemNeedsSignIn;

  // ---------------------------------------------------------------- langkah 4: promo
  const [promo, setPromo] = useState(() =>
    (initialPromo ?? "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, "")
      .slice(0, 40),
  );
  // Kode dari tautan promo menunggu nominal dipilih, lalu dipasang sekali secara otomatis.
  const [pendingPromo, setPendingPromo] = useState(promo);
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discount: bigint;
    description: { id: string; en: string };
  } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoChecking, setPromoChecking] = useState(false);

  function mapPromoError(code?: string, minSubtotal?: string): string {
    const clean = (code ?? "").replace(/^PROMO_/, "");
    switch (clean) {
      case "NOT_FOUND":
        return t("checkout.promo.errors.NOT_FOUND");
      case "INACTIVE":
        return t("checkout.promo.errors.INACTIVE");
      case "NOT_STARTED":
        return t("checkout.promo.errors.NOT_STARTED");
      case "EXPIRED":
        return t("checkout.promo.errors.EXPIRED");
      case "QUOTA_EXHAUSTED":
        return t("checkout.promo.errors.QUOTA_EXHAUSTED");
      case "USER_QUOTA_EXHAUSTED":
        return t("checkout.promo.errors.USER_QUOTA_EXHAUSTED");
      case "MIN_SUBTOTAL":
        return t("checkout.promo.errors.MIN_SUBTOTAL", {
          min: minSubtotal ? formatMoney(BigInt(minSubtotal), locale) : "–",
        });
      case "INVALID_SCOPE":
        return t("checkout.promo.errors.INVALID_SCOPE");
      case "NEW_USER_ONLY":
        return t("checkout.promo.errors.NEW_USER_ONLY");
      case "NOT_COMBINABLE_WITH_FLASH_SALE":
        return t("checkout.promo.errors.NOT_COMBINABLE_WITH_FLASH_SALE");
      default:
        return t("checkout.promo.errors.GENERIC");
    }
  }

  // ---------------------------------------------------------------- langkah 3: pembayaran & poin
  const promoDiscount =
    appliedPromo && subtotal !== null
      ? appliedPromo.discount > subtotal
        ? subtotal
        : appliedPromo.discount
      : 0n;
  const subtotalAfterPromo =
    subtotal !== null ? (subtotal > promoDiscount ? subtotal - promoDiscount : 0n) : null;

  const [usePoints, setUsePoints] = useState(false);
  const availPoints = viewer?.availablePoints ?? 0;
  const maxPts = useMemo(() => {
    if (subtotalAfterPromo === null || availPoints <= 0) return 0;
    return maxRedeemablePoints(
      subtotalAfterPromo,
      availPoints,
      pointsConfig.maxBp,
      pointsConfig.valueIdr,
    );
  }, [subtotalAfterPromo, availPoints, pointsConfig.maxBp, pointsConfig.valueIdr]);
  const pointsUsed = usePoints ? maxPts : 0;
  const pointsDiscount = pointDiscountAmount(pointsUsed, pointsConfig.valueIdr);
  const netSubtotal =
    subtotalAfterPromo !== null
      ? subtotalAfterPromo > pointsDiscount
        ? subtotalAfterPromo - pointsDiscount
        : 0n
      : null;

  const walletInfo = useMemo(
    () =>
      viewer
        ? {
            balance: BigInt(viewer.balance ?? "0"),
            verified: Boolean(viewer.emailVerified),
          }
        : null,
    [viewer],
  );

  const [method, setMethod] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<ReadonlySet<PaymentGroup>>(() => {
    const initial: PaymentGroup[] = [];
    if (viewer && methods.some((m) => m.group === "BALANCE")) initial.push("BALANCE");
    const firstGateway = PAYMENT_GROUPS.find(
      (g) => g !== "BALANCE" && methods.some((m) => m.group === g),
    );
    if (firstGateway) initial.push(firstGateway);
    return new Set(initial);
  });
  const { quotes, cheapest } = useMemo(() => {
    const usable = walletInfo ? methods : methods.filter((m) => m.group !== "BALANCE");
    const base = quoteMethods(usable, netSubtotal);
    const balMethod = usable.find((m) => m.group === "BALANCE");
    const balQuote = balMethod ? base.quotes[balMethod.code] : undefined;
    const balDisabled =
      balMethod &&
      (!walletInfo ||
        !walletInfo.verified ||
        (balQuote ? walletInfo.balance < balQuote.total : false));
    if (balDisabled && base.cheapest === balMethod?.code) {
      const alt = quoteMethods(
        usable.filter((m) => m.group !== "BALANCE"),
        netSubtotal,
      );
      return { quotes: base.quotes, cheapest: alt.cheapest };
    }
    return base;
  }, [methods, netSubtotal, walletInfo]);
  const methodObj = methods.find((m) => m.code === method) ?? null;
  const quote = method ? quotes[method] : undefined;
  const balanceBlocked =
    methodObj?.group === "BALANCE" &&
    (!walletInfo || !walletInfo.verified || (quote ? walletInfo.balance < quote.total : false));
  const paymentDone = methodObj !== null && !quote?.blocked && !balanceBlocked;

  // ---------------------------------------------------------------- langkah 5: kontak
  // Feedback klien: email WAJIB (notifikasi pesanan lewat email), WhatsApp opsional dengan
  // pilihan kode negara (+62 default). Pengguna login: keduanya terisi dari akun.
  const [waCc, setWaCc] = useState(() => countryCodeOf(viewer?.whatsapp ?? ""));
  const [wa, setWa] = useState(() => {
    const saved = (viewer?.whatsapp ?? "").replace(/\D/g, "");
    const cc = countryCodeOf(saved);
    // Tampil berpemisah: "6281234567890" → "812-3456-7890".
    return smartPhoneInput(saved ? `+${saved}` : "", cc).local;
  });
  const [waTouched, setWaTouched] = useState(false);
  const [email, setEmail] = useState(viewer?.email ?? "");
  const [emailTouched, setEmailTouched] = useState(false);
  const waEmpty = wa.trim() === "";
  const waNorm = waEmpty ? null : normalizePhoneIntl(waCc, wa);
  const waOk = waEmpty || waNorm !== null;
  const emailOk = email.trim() !== "" && isValidEmail(email);
  const contactDone = waOk && emailOk;

  async function applyPromoCode(rawCode: string, forItem: CheckoutItem | null = item) {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) return;
    setPendingPromo("");
    const item = forItem;
    if (!item) {
      setPromoError(t("checkout.promo.selectItemFirst"));
      return;
    }
    setPromoChecking(true);
    setPromoError(null);
    try {
      const res = await fetch("/api/promo/check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          code: clean,
          game: product.slug,
          sku: item.code,
          method: methodObj?.code,
          whatsapp: waNorm ?? undefined,
          email: emailOk ? email.trim() : undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        code?: string;
        discount?: string;
        minSubtotal?: string;
        description?: { id: string; en: string };
      } | null;
      if (!res.ok || !data?.ok || !data.discount) {
        setAppliedPromo(null);
        setPromoError(mapPromoError(data?.code, data?.minSubtotal));
        return;
      }
      setAppliedPromo({
        code: data.code ?? clean,
        discount: BigInt(data.discount),
        description: data.description ?? { id: "", en: "" },
      });
      setPromo(data.code ?? clean);
      setPromoError(null);
    } catch {
      setPromoError(t("checkout.promo.errors.GENERIC"));
    } finally {
      setPromoChecking(false);
    }
  }

  useEffect(() => {
    if (!appliedPromo || !item) return;
    const ctrl = new AbortController();
    const code = appliedPromo.code;
    fetch("/api/promo/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        code,
        game: product.slug,
        sku: item.code,
        method: methodObj?.code,
        whatsapp: waNorm ?? undefined,
        email: emailOk ? email.trim() : undefined,
      }),
      signal: ctrl.signal,
    })
      .then((r) => r.json())
      .then(
        (data: {
          ok?: boolean;
          code?: string;
          discount?: string;
          minSubtotal?: string;
          description?: { id: string; en: string };
        }) => {
          if (ctrl.signal.aborted) return;
          if (!data?.ok || !data.discount) {
            setAppliedPromo(null);
            setPromoError(mapPromoError(data?.code, data?.minSubtotal));
            return;
          }
          setAppliedPromo((prev) =>
            prev && prev.code === code
              ? {
                  code,
                  discount: BigInt(data.discount!),
                  description: data.description ?? prev.description,
                }
              : prev,
          );
        },
      )
      .catch(() => {
        // Abaikan jika dibatalkan saat pindah halaman.
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.code, methodObj?.code, waNorm]);

  // ---------------------------------------------------------------- ringkasan
  const fee = quote && netSubtotal !== null ? quote.fee : null;
  const total = quote && netSubtotal !== null ? quote.total : (netSubtotal ?? 0n);
  // Feedback R12: harga asli sebelum potongan (harga coret SKU + promo + poin) untuk dicoret.
  const skuSaving =
    item?.compareAtPrice && item.compareAtPrice > item.price
      ? item.compareAtPrice - item.price
      : 0n;
  const savings = item ? skuSaving + promoDiscount + pointsDiscount : 0n;
  const originalTotal = savings > 0n ? total + savings : null;
  const missing: MissingStep[] = [];
  if (!accountDone) missing.push({ id: STEP.account, label: t("checkout.steps.account") });
  if (!itemDone) missing.push({ id: STEP.item, label: t("checkout.steps.item") });
  if (!paymentDone) missing.push({ id: STEP.payment, label: t("checkout.steps.payment") });
  if (!contactDone) missing.push({ id: STEP.contact, label: t("checkout.steps.contact") });
  const ready = missing.length === 0;
  /** Benar-benar semua terisi, termasuk yang opsional (kode promo & WhatsApp). */
  const allFilled = ready && appliedPromo !== null && waNorm !== null;
  /** Langkah wajib pertama yang belum lengkap → disorot solid & tujuan gulir otomatis. */
  const nextStep = missing[0]?.id ?? null;
  const stepLabels = {
    done: t("checkout.stepDone"),
    current: t("checkout.stepCurrent"),
    todo: t("checkout.stepTodo"),
  };

  const accountValues = product.fields.map((f) => validation.values[f.key]).filter(Boolean);
  const idText =
    validation.ok && accountValues.length > 0
      ? `${accountValues[0]}${accountValues.length > 1 ? ` (${accountValues.slice(1).join(" / ")})` : ""}`
      : null;
  const nickname = check.status === "FOUND" && check.nickname ? check.nickname : null;
  const accountLabel = idText;
  const itemLabel = item ? item.name[contentLocale(locale)] : null;
  const methodName = methodObj ? methodObj.name[contentLocale(locale)] : null;

  // ---------------------------------------------------------------- C13 & konfirmasi
  const [blink, setBlink] = useState(0);
  const [highlight, setHighlight] = useState<string | null>(null);
  const highlightTimer = useRef<number | undefined>(undefined);

  function goToStep(id: string) {
    scrollToStep(id);
    setHighlight(id);
    window.clearTimeout(highlightTimer.current);
    highlightTimer.current = window.setTimeout(() => setHighlight(null), 600);
  }

  // Gulir otomatis (feedback Maple R8): setelah satu langkah selesai lewat pilihan (ID ditemukan,
  // nominal, metode, kode promo), halaman bergulir ke langkah berikutnya. Tanpa pop up (D-060):
  // jeda singkat supaya tanda terpilih sempat terlihat, dan batal bila pembeli menggulir,
  // mengetuk, atau mengetik sendiri. Tidak memicu saat mengetik.
  const nextStepRef = useRef(nextStep);
  const allFilledRef = useRef(allFilled);
  useEffect(() => {
    nextStepRef.current = nextStep;
    allFilledRef.current = allFilled;
  });
  const cancelAdvance = useRef<() => void>(() => {});
  /** Sheet ringkasan HP sudah pernah terbuka sendiri untuk form yang lengkap ini. */
  const sheetShown = useRef(false);
  useEffect(() => () => cancelAdvance.current(), []);
  function scheduleAdvance(ms: number) {
    cancelAdvance.current();
    const events = ["wheel", "touchmove", "pointerdown", "keydown"] as const;
    const stop = () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, stop));
    };
    const timer = window.setTimeout(() => {
      stop();
      // HP & semua terisi: sheet ringkasan yang akan muncul, halaman tidak perlu digulir.
      if (allFilledRef.current && !sheetShown.current && isCompactCheckout()) return;
      goToStep(nextStepRef.current ?? STEP.contact);
    }, ms);
    events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    cancelAdvance.current = stop;
  }

  const accountSig =
    accountDone && check.status === "FOUND" ? `${accountKey}|${check.nickname}` : null;
  const itemSig = itemDone ? (item?.code ?? null) : null;
  const methodSig = paymentDone ? (methodObj?.code ?? null) : null;
  const promoSig = appliedPromo?.code ?? null;
  const prevSigs = useRef({ accountSig, itemSig, methodSig, promoSig });
  useEffect(() => {
    const prev = prevSigs.current;
    prevSigs.current = { accountSig, itemSig, methodSig, promoSig };
    if (
      (promoSig && promoSig !== prev.promoSig) ||
      (methodSig && methodSig !== prev.methodSig) ||
      (itemSig && itemSig !== prev.itemSig)
    ) {
      scheduleAdvance(450);
    } else if (accountSig && accountSig !== prev.accountSig) {
      // Lebih lama: beri waktu membaca nickname yang ditemukan.
      scheduleAdvance(1200);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountSig, itemSig, methodSig, promoSig]);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  // HP: begitu semua terisi termasuk promo & WhatsApp, ringkasan terbuka sendiri — sekali saja,
  // sampai form sempat tidak lengkap lagi. Saat masih mengetik ditunggu sampai berhenti, dan mengantre bila
  // ada dialog lain yang terbuka.
  useEffect(() => {
    if (!allFilled) {
      sheetShown.current = false;
      return;
    }
    if (sheetShown.current || !isCompactCheckout()) return;
    let timer = 0;
    const tryOpen = () => {
      if (sheetShown.current) return;
      if (document.querySelector("dialog[open]")) {
        timer = window.setTimeout(tryOpen, 600);
        return;
      }
      sheetShown.current = true;
      if (isTyping()) (document.activeElement as HTMLElement).blur();
      setSheetOpen(true);
    };
    timer = window.setTimeout(tryOpen, isTyping() ? 1600 : 700);
    return () => window.clearTimeout(timer);
  }, [allFilled, accountKey, item?.code, methodObj?.code, wa, email]);
  const [agreed, setAgreed] = useState(false);
  const [submit, setSubmit] = useState<SubmitState>("idle");
  const [updatedTotal, setUpdatedTotal] = useState<bigint | null>(null);
  const [orderPromoError, setOrderPromoError] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [pinErrorText, setPinErrorText] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState("");
  const [attempt, setAttempt] = useState(0);
  const idemKey = useRef("");
  const needsPin = methodObj?.group === "BALANCE";
  const creatingPin = needsPin && !viewer?.hasPin;

  function onBuy() {
    if (!ready) {
      // C13: kedip daftar + gulir ke langkah pertama yang belum lengkap; tampilkan error field.
      setBlink((b) => b + 1);
      setTouched(Object.fromEntries(product.fields.map((f) => [f.key, true])));
      setWaTouched(true);
      setEmailTouched(true);
      if (missing[0]) goToStep(missing[0].id);
      return;
    }
    sheetShown.current = true;
    idemKey.current = newKey();
    setAgreed(true);
    setUpdatedTotal(null);
    setOrderPromoError(null);
    setPin("");
    setPinConfirm("");
    setPinErrorText(null);
    setSubmit("idle");
    setConfirmOpen(true);
  }

  async function pay() {
    if (!item || !methodObj) return;
    if (needsPin) {
      const pinFmt = /^\d{6}$/.test(pin);
      if (!pinFmt || (creatingPin && pin !== pinConfirm)) {
        setPinErrorText(!pinFmt ? t("checkout.pin.errors.format") : t("checkout.pin.errors.match"));
        setSubmit("pin");
        return;
      }
    }
    setSubmit("sending");
    setAttempt((a) => a + 1);
    if (willSaveId) {
      // Simpan ID saat konfirmasi (CHK-16). Gagal simpan tidak menghalangi pembayaran.
      try {
        await fetch("/api/account/game-ids", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            game: product.slug,
            account: validation.values,
            nickname: check.status === "FOUND" ? check.nickname : undefined,
          }),
        });
      } catch {
        // Diabaikan: pembeli tetap bisa menyimpan dari Akun › ID game.
      }
    }
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": idemKey.current },
        body: JSON.stringify({
          game: product.slug,
          sku: item.code,
          method: methodObj.code,
          account: validation.values,
          whatsapp: waNorm ?? undefined,
          email: email.trim(),
          locale,
          pointsUsed: pointsUsed > 0 ? pointsUsed : undefined,
          promoCode: appliedPromo ? appliedPromo.code : undefined,
          expectedTotal: total.toString(),
          ...(needsPin && { pin, ...(creatingPin && { pinConfirm }) }),
          ...(captcha && { turnstileToken: captcha }),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        status?: string;
        invoice?: string;
        token?: string;
        currentTotal?: string;
        attemptsLeft?: number;
        lockedUntil?: string;
        pinError?: string;
      } | null;

      if ((res.status === 201 || res.status === 200) && data?.invoice && data?.token) {
        setConfirmOpen(false);
        router.push(
          `/${locale}/order/${encodeURIComponent(data.invoice)}?t=${encodeURIComponent(data.token)}` as never,
        );
        return;
      }
      if (res.status === 400 && data?.status?.startsWith("PROMO_")) {
        const msg = mapPromoError(data.status);
        setAppliedPromo(null);
        setPromoError(msg);
        setOrderPromoError(msg);
        setSubmit("promoInvalid");
        return;
      }
      if (res.status === 409 && data?.status === "PRICE_CHANGED") {
        setUpdatedTotal(data.currentTotal ? BigInt(data.currentTotal) : null);
        setSubmit("priceChanged");
        router.refresh();
        return;
      }
      if (data?.status === "CAPTCHA_REQUIRED" || data?.status === "CAPTCHA_FAILED") {
        setPinErrorText(t("checkout.confirm.captcha"));
        setSubmit("pin");
        return;
      }
      if (data?.status?.startsWith("PIN_")) {
        setPinErrorText(
          data.status === "PIN_WRONG"
            ? t("checkout.pin.errors.wrong", { left: data.attemptsLeft ?? 0 })
            : data.status === "PIN_LOCKED"
              ? t("checkout.pin.errors.locked")
              : data.status === "PIN_INVALID" && data.pinError === "weak"
                ? t("checkout.pin.errors.weak")
                : data.status === "PIN_INVALID" && data.pinError === "match"
                  ? t("checkout.pin.errors.match")
                  : t("checkout.pin.errors.format"),
        );
        setPin("");
        setSubmit("pin");
        if (data.status === "PIN_INVALID" || data.status === "PIN_REQUIRED") router.refresh();
        return;
      }
      if (res.status === 409 && data?.status === "INSUFFICIENT_BALANCE") {
        setSubmit("insufficientBalance");
        router.refresh();
        return;
      }
      if (res.status === 403 && data?.status === "BLOCKED") {
        setSubmit("blocked");
        return;
      }
      if (data?.status === "WEEKLY_LIMIT" || data?.status === "LOGIN_REQUIRED") {
        setSubmit(data.status === "WEEKLY_LIMIT" ? "weeklyLimit" : "loginRequired");
        return;
      }
      if (res.status === 429) {
        setSubmit("rateLimited");
        return;
      }
      if (res.status === 502) {
        setSubmit("gatewayDown");
        return;
      }
      setSubmit(res.status === 501 ? "notReady" : "failed");
    } catch {
      setSubmit("failed");
    }
  }

  const summaryProps = {
    product,
    itemLabel,
    accountLabel,
    accountNick: nickname,
    methodName,
    subtotal,
    promoDiscount,
    pointsDiscount,
    fee,
    total,
    originalTotal,
    missing,
    blinkMissing: blink,
    ready,
    locale,
    onMissing: goToStep,
  };

  const activeGroup = product.groups.find((g) => g.id === groupId) ?? product.groups[0];

  return (
    <>
      <NoticeQueue notices={[product.categoryNotice, activeGroup?.notice]} locale={locale} />
      <div className="mt-6 grid grid-cols-[minmax(0,8fr)_minmax(0,4fr)] items-start gap-6 max-[960px]:grid-cols-1">
        <div>
          <Step
            id={STEP.account}
            n={1}
            title={t("checkout.steps.account")}
            done={accountDone}
            stateLabels={stepLabels}
            highlight={highlight === STEP.account}
            current={nextStep === STEP.account}
          >
            {viewer && viewer.saved.length > 0 && product.fields.length > 0 ? (
              <SavedIdPicker
                saved={viewer.saved}
                value={matchedSaved?.id ?? ""}
                locale={locale}
                onPick={pickSaved}
              />
            ) : null}
            <AccountStep
              fields={product.fields}
              values={values}
              errors={validation.errors}
              touched={touched}
              idCheckSupported={product.idCheck}
              loginViaWhatsapp={product.loginViaWhatsapp}
              check={check}
              manualConfirm={manualConfirm}
              locale={locale}
              onChange={(key, value) => setValues((v) => ({ ...v, [key]: value }))}
              onBlur={(key) => setTouched((v) => ({ ...v, [key]: true }))}
              onManualConfirm={(on) => setConfirmedKey(on ? accountKey : null)}
            />
            {viewer && product.fields.length > 0 && matchedSaved === null ? (
              <SaveIdOption
                checked={saveId}
                canSaveMore={viewer.canSaveMore}
                max={viewer.maxSaved}
                locale={locale}
                onChange={setSaveId}
              />
            ) : null}
          </Step>

          <Step
            id={STEP.item}
            n={2}
            title={t("checkout.steps.item")}
            done={itemDone}
            stateLabels={stepLabels}
            highlight={highlight === STEP.item}
            current={nextStep === STEP.item}
          >
            <ItemGrid
              groups={product.groups}
              groupId={groupId}
              selectedId={itemId}
              locale={locale}
              onGroupChange={setGroupId}
              onSelect={(i) => {
                setItemId(i.id);
                if (pendingPromo && !appliedPromo) {
                  void applyPromoCode(pendingPromo, i);
                }
              }}
            />
            {item && item.weeklyLimit > 0 ? (
              <div
                role="status"
                data-testid="weekly-limit-note"
                className="mt-3 flex flex-wrap items-center justify-between gap-3 border border-gold/40 bg-gold-tint px-4 py-3 text-[14px]"
              >
                <div>
                  <p>{t("checkout.weeklyLimit.note", { count: item.weeklyLimit })}</p>
                  {itemNeedsSignIn ? (
                    <p className="mt-0.5 text-[13px] text-fog">
                      {t("checkout.weeklyLimit.signInNote")}
                    </p>
                  ) : null}
                </div>
                {itemNeedsSignIn ? (
                  <Link
                    href={
                      `${localePath(locale, "/auth/sign-in")}?next=${encodeURIComponent(`/${locale}/topup/${product.slug}`)}` as Route
                    }
                    className={buttonClasses({ variant: "secondary", size: "sm" })}
                  >
                    {t("checkout.weeklyLimit.signIn")}
                  </Link>
                ) : null}
              </div>
            ) : null}
          </Step>

          <Step
            id={STEP.payment}
            n={3}
            title={t("checkout.steps.payment")}
            done={paymentDone}
            stateLabels={stepLabels}
            highlight={highlight === STEP.payment}
            current={nextStep === STEP.payment}
          >
            <PaymentGroups
              methods={methods}
              quotes={quotes}
              cheapest={cheapest}
              selected={method}
              openGroups={openGroups}
              hasItem={item !== null}
              walletInfo={walletInfo}
              savings={savings}
              earnPoints={pointsForNet(
                netSubtotal ?? 0n,
                pointsConfig.earnBp,
                pointsConfig.valueIdr,
                pointsUsed,
              )}
              signedIn={viewer !== null}
              locale={locale}
              onToggleGroup={(g) =>
                setOpenGroups((prev) => {
                  const next = new Set(prev);
                  if (next.has(g)) next.delete(g);
                  else next.add(g);
                  return next;
                })
              }
              onSelect={setMethod}
            />
            {viewer && (viewer.availablePoints ?? 0) > 0 ? (
              <div className="mt-3 border border-gold/40 bg-gold-tint px-4 py-3">
                <label className="flex cursor-pointer items-center gap-3 text-[14px]">
                  <input
                    type="checkbox"
                    data-testid="checkout-use-points"
                    checked={usePoints}
                    disabled={maxPts <= 0}
                    onChange={(e) => setUsePoints(e.target.checked)}
                    className="size-4 shrink-0 accent-gold"
                  />
                  <Coins size={16} className="shrink-0 text-gold" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block leading-5 font-medium max-[600px]:text-[13px]">
                      {t("checkout.points.use")}
                    </span>
                    <span className="num block text-[12px] leading-4 text-gold">
                      {/* Satu angka saja; "x dari y" hanya bila tidak semua poin bisa dipakai. */}
                      {maxPts > 0 && maxPts < (viewer.availablePoints ?? 0)
                        ? t("checkout.points.partial", {
                            used: formatInteger(maxPts, locale),
                            points: formatInteger(viewer.availablePoints ?? 0, locale),
                          })
                        : t("checkout.points.available", {
                            points: formatInteger(viewer.availablePoints ?? 0, locale),
                          })}
                    </span>
                    {pointsConfig.earnBp > 0 ? (
                      <span
                        data-testid="points-no-earn"
                        className="mt-0.5 block text-[12px] leading-4 text-fog"
                      >
                        {t("checkout.points.noEarn")}
                      </span>
                    ) : null}
                  </span>
                </label>
              </div>
            ) : null}
          </Step>

          <Step
            id={STEP.promo}
            n={4}
            title={t("checkout.steps.promo")}
            done={appliedPromo !== null}
            stateLabels={stepLabels}
            aside={t("checkout.optional")}
          >
            {appliedPromo ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border border-volt bg-carbon px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-mono text-[14px] font-bold text-volt"
                      data-testid="promo-applied-code"
                    >
                      {appliedPromo.code}
                    </span>
                    <span className="num text-[13px] font-semibold text-peach">
                      −{formatMoney(promoDiscount, locale)}
                    </span>
                  </div>
                  {appliedPromo.description[contentLocale(locale)] ? (
                    <p className="mt-0.5 text-[12px] text-fog">
                      {appliedPromo.description[contentLocale(locale)]}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  data-testid="promo-remove"
                  onClick={() => {
                    setAppliedPromo(null);
                    setPromoError(null);
                  }}
                  className="h-9 border border-steel px-3 text-[13px] font-semibold text-fog transition-colors duration-[140ms] hover:border-bone hover:text-bone"
                >
                  {t("checkout.promo.remove")}
                </button>
              </div>
            ) : (
              <>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void applyPromoCode(promo);
                  }}
                >
                  <label htmlFor="promo" className="sr-only">
                    {t("checkout.promo.label")}
                  </label>
                  <div className="flex h-12 min-w-0 flex-1 items-center border border-steel bg-graphite transition-colors duration-[140ms] focus-within:border-bone">
                    <input
                      id="promo"
                      value={promo}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={t("checkout.promo.placeholder")}
                      onChange={(e) => {
                        setPromo(e.target.value.toUpperCase());
                        setPromoError(null);
                      }}
                      className="h-full min-w-0 flex-1 bg-transparent px-3.5 uppercase outline-none placeholder:text-ash placeholder:normal-case"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={promoChecking}
                    className="h-12 flex-none border border-steel px-5 font-semibold max-[600px]:px-4 transition-colors duration-[140ms] hover:border-bone disabled:opacity-50"
                  >
                    {promoChecking ? t("checkout.promo.checking") : t("checkout.promo.apply")}
                  </button>
                </form>
                {publicPromos.length > 0 ? (
                  <PromoChips
                    promos={publicPromos}
                    locale={locale}
                    onPick={(code) => {
                      setPromo(code);
                      void applyPromoCode(code);
                    }}
                  />
                ) : null}
              </>
            )}
            <p
              role="status"
              data-testid="promo-status"
              className={cx(
                "mt-1.5 text-[13px] leading-5",
                promoError
                  ? "text-peach"
                  : appliedPromo || (pendingPromo && promo && !item)
                    ? "text-volt"
                    : "sr-only",
              )}
            >
              {promoError
                ? promoError
                : appliedPromo
                  ? t("checkout.promo.applied", {
                      code: appliedPromo.code,
                      amount: formatMoney(promoDiscount, locale),
                    })
                  : pendingPromo && promo && !item
                    ? t("checkout.promo.pendingItem", { code: promo })
                    : ""}
            </p>
          </Step>

          <Step
            id={STEP.contact}
            n={5}
            title={t("checkout.steps.contact")}
            done={contactDone}
            stateLabels={stepLabels}
            highlight={highlight === STEP.contact}
            current={nextStep === STEP.contact}
          >
            <ContactFields
              wa={wa}
              waCc={waCc}
              onWaCc={setWaCc}
              email={email}
              waError={waTouched && !waOk}
              emailError={emailTouched && !emailOk}
              locale={locale}
              onWa={setWa}
              onEmail={setEmail}
              onWaBlur={() => setWaTouched(true)}
              onEmailBlur={() => setEmailTouched(true)}
            />
          </Step>

          {children}
        </div>

        <aside aria-labelledby="sum-title" className="cf sticky top-[120px] max-[960px]:hidden">
          <div className="in p-5">
            <OrderSummary {...summaryProps} headingId="sum-title" onBuy={onBuy} />
          </div>
        </aside>
      </div>

      {item ? (
        <MobileBar
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          total={total}
          originalTotal={originalTotal}
          ready={ready}
          locale={locale}
          onBuy={onBuy}
        >
          {(close) => (
            <OrderSummary
              {...summaryProps}
              onBuy={() => {
                close();
                onBuy();
              }}
              onMissing={(id) => {
                close();
                goToStep(id);
              }}
            />
          )}
        </MobileBar>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        hero={
          <div className="flex items-center gap-3 border border-steel bg-graphite/50 p-3">
            <span className="relative size-14 shrink-0 overflow-hidden">
              {product.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- media CMS lokal
                <img src={product.coverUrl} alt="" className="chamfer-btn size-full object-cover" />
              ) : (
                <span className="grid size-full place-items-center bg-carbon text-[13px] font-bold text-fog">
                  {product.initials}
                </span>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] text-fog">{product.name[contentLocale(locale)]}</p>
              {item ? (
                <p className="mt-0.5 flex items-center gap-2 text-[18px] leading-6 font-bold">
                  <ItemIcon spec={item.icon} qty={item.baseQty + item.bonusQty} size={36} />
                  <span className="truncate">{itemLabel}</span>
                </p>
              ) : null}
              {item && item.bonusQty > 0 ? (
                <p className="num mt-0.5 text-[12px] font-semibold text-gold">
                  {t("checkout.item.bonusRibbon", { bonus: formatInteger(item.bonusQty, locale) })}
                </p>
              ) : null}
            </div>
          </div>
        }
        rows={[
          ...(idText
            ? [
                {
                  key: "account",
                  label: t("checkout.confirm.rows.account"),
                  value: nickname ?? idText,
                  sub: nickname ? <span className="font-mono">{idText}</span> : undefined,
                  icon: <UserRound size={16} strokeWidth={1.75} />,
                },
              ]
            : []),
          {
            key: "method",
            label: t("checkout.confirm.rows.method"),
            value: methodObj ? (
              <>
                <PayLogo name={methodName ?? ""} logoUrl={methodObj.logoUrl} />
                <span className="truncate">{methodName}</span>
              </>
            ) : (
              "–"
            ),
            icon: <CreditCard size={16} strokeWidth={1.75} />,
          },
          ...(promoDiscount > 0n
            ? [
                {
                  key: "promo",
                  label: t("checkout.summary.promoDiscount"),
                  value: `-${formatMoney(promoDiscount, locale)}`,
                  sub: appliedPromo ? (
                    <span className="font-mono">{appliedPromo.code}</span>
                  ) : undefined,
                  icon: <TicketPercent size={16} strokeWidth={1.75} />,
                  positive: true,
                },
              ]
            : []),
          ...(pointsDiscount > 0n
            ? [
                {
                  key: "points",
                  label: t("checkout.summary.pointsDiscount"),
                  value: `-${formatMoney(pointsDiscount, locale)}`,
                  icon: <Coins size={16} strokeWidth={1.75} />,
                  tone: "gold" as const,
                  positive: true,
                },
              ]
            : []),
          {
            key: "email",
            label: t("checkout.confirm.rows.email"),
            value: <span className="break-all">{email.trim()}</span>,
            icon: <Mail size={16} strokeWidth={1.75} />,
          },
          {
            key: "wa",
            label: t("checkout.confirm.rows.whatsapp"),
            value: waNorm
              ? (() => {
                  const d = smartPhoneInput(`+${waNorm}`, waCc);
                  return `+${d.countryCode} ${d.local.replace(/^0+/, "")}`;
                })()
              : "–",
            icon: <MessageCircle size={16} strokeWidth={1.75} />,
          },
        ]}
        total={total}
        originalTotal={originalTotal}
        terms={product.terms[contentLocale(locale)]}
        needsAgreement
        agreed={agreed}
        submit={submit}
        updatedTotal={updatedTotal}
        promoErrorText={orderPromoError}
        pinErrorText={pinErrorText}
        pinSection={
          <>
            {needsPin ? (
              <PinFields
                open={confirmOpen}
                creating={creatingPin}
                pin={pin}
                pinConfirm={pinConfirm}
                onPin={setPin}
                onPinConfirm={setPinConfirm}
                locale={locale}
              />
            ) : null}
            {confirmOpen ? (
              <div className="mt-4">
                <Turnstile locale={locale} resetKey={attempt} onToken={setCaptcha} />
              </div>
            ) : null}
          </>
        }
        locale={locale}
        onAgree={setAgreed}
        onClose={() => setConfirmOpen(false)}
        onPay={pay}
        onShowTerms={() => {
          setConfirmOpen(false);
          window.dispatchEvent(new Event(SHOW_TERMS_EVENT));
          scrollToStep("info");
        }}
      />
    </>
  );
}

/** PIN transaksi 6 digit di dialog konfirmasi (D-039). Belum punya PIN → buat sekaligus. */
function PinFields({
  open,
  creating,
  pin,
  pinConfirm,
  onPin,
  onPinConfirm,
  locale,
}: {
  open: boolean;
  creating: boolean;
  pin: string;
  pinConfirm: string;
  onPin: (v: string) => void;
  onPinConfirm: (v: string) => void;
  locale: Locale;
}) {
  const t = createTranslator(locale);
  const digits = (v: string) => v.replace(/\D/g, "").slice(0, 6);
  const boxRef = useRef<HTMLDivElement>(null);
  // Di HP isian PIN ada di bawah lipatan dialog → gulir ke sana begitu dialog konfirmasi terbuka.
  useEffect(() => {
    if (!open || !window.matchMedia("(max-width: 960px)").matches) return;
    const timer = window.setTimeout(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      boxRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [open]);
  return (
    <div ref={boxRef} className="mt-4 border border-steel bg-graphite p-3.5">
      <p className="text-[14px] font-medium">
        {creating ? t("checkout.pin.createTitle") : t("checkout.pin.title")}
        <InfoTip className="ml-1 -my-1">
          {creating ? t("checkout.pin.createInfo") : t("checkout.pin.info")}
        </InfoTip>
      </p>
      <div className="mt-3 grid gap-3 min-[601px]:grid-cols-2">
        <TextField
          id="pin"
          label={creating ? t("checkout.pin.new") : t("checkout.pin.label")}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          value={pin}
          onChange={(e) => onPin(digits(e.target.value))}
          className="t-mono tracking-[0.3em]"
        />
        {creating ? (
          <TextField
            id="pin-confirm"
            label={t("checkout.pin.confirm")}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            value={pinConfirm}
            onChange={(e) => onPinConfirm(digits(e.target.value))}
            className="t-mono tracking-[0.3em]"
          />
        ) : null}
      </div>
    </div>
  );
}

function ContactFields({
  wa,
  waCc,
  email,
  waError,
  emailError,
  locale,
  onWa,
  onWaCc,
  onEmail,
  onWaBlur,
  onEmailBlur,
}: {
  wa: string;
  waCc: string;
  email: string;
  waError: boolean;
  emailError: boolean;
  locale: Locale;
  onWa: (v: string) => void;
  onWaCc: (v: string) => void;
  onEmail: (v: string) => void;
  onWaBlur: () => void;
  onEmailBlur: () => void;
}) {
  const t = createTranslator(locale);
  return (
    <div className="grid grid-cols-2 gap-3 max-[600px]:grid-cols-1">
      <TextField
        id="email"
        label={t("checkout.contact.email")}
        required
        type="email"
        inputMode="email"
        autoComplete="email"
        value={email}
        placeholder={t("checkout.contact.emailPlaceholder")}
        hint={t("checkout.contact.emailHint")}
        error={emailError ? t("checkout.contact.emailError") : undefined}
        onChange={(e) => onEmail(e.target.value)}
        onBlur={onEmailBlur}
      />
      <PhoneField
        id="wa"
        label={t("checkout.contact.whatsapp")}
        value={wa}
        countryCode={waCc}
        placeholder={
          waCc === "62"
            ? t("checkout.contact.whatsappPlaceholder")
            : t("checkout.contact.whatsappPlaceholderIntl")
        }
        hint={t("checkout.contact.whatsappHint")}
        error={waError ? t("checkout.contact.whatsappError") : undefined}
        onChange={(next) => {
          if (next.countryCode !== waCc) onWaCc(next.countryCode);
          onWa(next.local);
        }}
        onBlur={onWaBlur}
        ccLabel={t("checkout.contact.countryCode")}
        locale={locale}
      />
    </div>
  );
}
