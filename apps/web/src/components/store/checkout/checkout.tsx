"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { TextField } from "@/components/ui/text-field";
import { createTranslator, type Locale } from "@/i18n";
import { isValidEmail, normalizeWhatsApp, validateAccount } from "@/lib/checkout/account";
import {
  PAYMENT_GROUPS,
  quoteMethods,
  type PaymentGroup,
  type PayMethod,
} from "@/lib/checkout/totals";
import { cx } from "@/lib/cx";
import type { CheckoutItem, ProductDetail } from "@/server/catalog/product";

import { AccountStep, needsManualConfirm, type IdCheck } from "./account-step";
import { ConfirmDialog, type SubmitState } from "./confirm-dialog";
import { SHOW_TERMS_EVENT } from "./info-tabs";
import { ItemGrid } from "./item-grid";
import { MobileBar } from "./mobile-bar";
import { OrderSummary, type MissingStep } from "./order-summary";
import { PaymentGroups } from "./payment-groups";
import { SavedIdPicker, SaveIdOption, type SavedOption } from "./saved-ids";
import { Step } from "./step";

/** Pembeli yang masuk (CHK-04/16). `null` = tamu: checkout tidak berubah. */
export type CheckoutViewer = {
  /** WhatsApp dari profil, format tampil (+62…), atau "" bila belum diisi. */
  whatsapp: string;
  email: string;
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
  children,
}: {
  product: ProductDetail;
  methods: PayMethod[];
  locale: Locale;
  viewer?: CheckoutViewer | null;
  /** `?id=` dari Akun › ID game → field akun langsung terisi ID itu. */
  initialSavedId?: string;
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

  // ---------------------------------------------------------------- langkah 3: pembayaran
  const [method, setMethod] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<ReadonlySet<PaymentGroup>>(() => {
    const first = PAYMENT_GROUPS.find((g) => methods.some((m) => m.group === g));
    return new Set(first ? [first] : []);
  });
  const { quotes, cheapest } = useMemo(() => quoteMethods(methods, subtotal), [methods, subtotal]);
  const methodObj = methods.find((m) => m.code === method) ?? null;
  const quote = method ? quotes[method] : undefined;
  const paymentDone = methodObj !== null && !quote?.blocked;

  // ---------------------------------------------------------------- langkah 4–5
  const [promo, setPromo] = useState("");
  const [promoTried, setPromoTried] = useState(false);
  const [wa, setWa] = useState(viewer?.whatsapp ?? "");
  const [waTouched, setWaTouched] = useState(false);
  const [email, setEmail] = useState(viewer?.email ?? "");
  const [emailTouched, setEmailTouched] = useState(false);
  const waNorm = normalizeWhatsApp(wa);
  const emailOk = isValidEmail(email);
  const contactDone = waNorm !== null && emailOk;

  // ---------------------------------------------------------------- ringkasan
  const fee = quote && subtotal !== null ? quote.fee : null;
  const total = quote && subtotal !== null ? quote.total : (subtotal ?? 0n);
  const missing: MissingStep[] = [];
  if (!accountDone) missing.push({ id: STEP.account, label: t("checkout.steps.account") });
  if (!item) missing.push({ id: STEP.item, label: t("checkout.steps.item") });
  if (!paymentDone) missing.push({ id: STEP.payment, label: t("checkout.steps.payment") });
  if (!contactDone) missing.push({ id: STEP.contact, label: t("checkout.steps.contact") });
  const ready = missing.length === 0;

  const accountValues = product.fields.map((f) => validation.values[f.key]).filter(Boolean);
  const idText =
    validation.ok && accountValues.length > 0
      ? `${accountValues[0]}${accountValues.length > 1 ? ` (${accountValues.slice(1).join(" / ")})` : ""}`
      : null;
  const nickname = check.status === "FOUND" && check.nickname ? check.nickname : null;
  const accountLabel = idText ? (nickname ? `${nickname} · ${idText}` : idText) : null;
  const itemLabel = item ? item.name[locale] : null;
  const methodName = methodObj ? methodObj.name[locale] : null;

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

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [submit, setSubmit] = useState<SubmitState>("idle");
  const [updatedTotal, setUpdatedTotal] = useState<bigint | null>(null);
  const idemKey = useRef("");

  function onBuy() {
    if (!ready) {
      // C13: kedip daftar + gulir ke langkah pertama yang belum lengkap; tampilkan error field.
      setBlink((b) => b + 1);
      setTouched(Object.fromEntries(product.fields.map((f) => [f.key, true])));
      setWaTouched(true);
      if (missing[0]) goToStep(missing[0].id);
      return;
    }
    idemKey.current = newKey();
    setAgreed(false);
    setUpdatedTotal(null);
    setSubmit("idle");
    setConfirmOpen(true);
  }

  async function pay() {
    if (!item || !methodObj || !waNorm) return;
    setSubmit("sending");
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
          whatsapp: waNorm,
          email: email.trim() || undefined,
          locale,
          expectedTotal: total.toString(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        status?: string;
        invoice?: string;
        token?: string;
        currentTotal?: string;
      } | null;

      if ((res.status === 201 || res.status === 200) && data?.invoice && data?.token) {
        setConfirmOpen(false);
        router.push(
          `/${locale}/order/${encodeURIComponent(data.invoice)}?t=${encodeURIComponent(data.token)}` as never,
        );
        return;
      }
      if (res.status === 409 && data?.status === "PRICE_CHANGED") {
        setUpdatedTotal(data.currentTotal ? BigInt(data.currentTotal) : null);
        setSubmit("priceChanged");
        router.refresh();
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
    methodName,
    subtotal,
    fee,
    total,
    missing,
    blinkMissing: blink,
    ready,
    locale,
    onMissing: goToStep,
  };

  return (
    <>
      <div className="mt-6 grid grid-cols-[minmax(0,8fr)_minmax(0,4fr)] items-start gap-6 max-[960px]:grid-cols-1">
        <div>
          <Step
            id={STEP.account}
            n={1}
            title={t("checkout.steps.account")}
            done={accountDone}
            doneLabel={t("checkout.stepDone")}
            highlight={highlight === STEP.account}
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
            done={item !== null}
            doneLabel={t("checkout.stepDone")}
            highlight={highlight === STEP.item}
          >
            <ItemGrid
              groups={product.groups}
              groupId={groupId}
              selectedId={itemId}
              locale={locale}
              onGroupChange={setGroupId}
              onSelect={(i) => setItemId(i.id)}
            />
          </Step>

          <Step
            id={STEP.payment}
            n={3}
            title={t("checkout.steps.payment")}
            done={paymentDone}
            doneLabel={t("checkout.stepDone")}
            highlight={highlight === STEP.payment}
          >
            <PaymentGroups
              methods={methods}
              quotes={quotes}
              cheapest={cheapest}
              selected={method}
              openGroups={openGroups}
              hasItem={item !== null}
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
          </Step>

          <Step
            id={STEP.promo}
            n={4}
            title={t("checkout.steps.promo")}
            done
            doneLabel={t("checkout.stepDone")}
            aside={t("checkout.optional")}
          >
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (promo.trim()) setPromoTried(true);
              }}
            >
              <label htmlFor="promo" className="sr-only">
                {t("checkout.promo.label")}
              </label>
              <div className="flex h-12 flex-1 items-center border border-steel bg-graphite transition-colors duration-[140ms] focus-within:border-bone">
                <input
                  id="promo"
                  value={promo}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={t("checkout.promo.placeholder")}
                  onChange={(e) => {
                    setPromo(e.target.value.toUpperCase());
                    setPromoTried(false);
                  }}
                  className="h-full min-w-0 flex-1 bg-transparent px-3.5 uppercase outline-none placeholder:text-ash placeholder:normal-case"
                />
              </div>
              <button
                type="submit"
                className="h-12 border border-steel px-5 font-semibold transition-colors duration-[140ms] hover:border-bone"
              >
                {t("checkout.promo.apply")}
              </button>
            </form>
            <p
              role="status"
              className={cx("mt-1.5 text-[13px] leading-5 text-fog", !promoTried && "sr-only")}
            >
              {promoTried ? t("checkout.promo.unavailable") : ""}
            </p>
          </Step>

          <Step
            id={STEP.contact}
            n={5}
            title={t("checkout.steps.contact")}
            done={contactDone}
            doneLabel={t("checkout.stepDone")}
            highlight={highlight === STEP.contact}
          >
            <ContactFields
              wa={wa}
              email={email}
              waError={waTouched && waNorm === null}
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
        <MobileBar total={total} ready={ready} locale={locale} onBuy={onBuy}>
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
        rows={[
          { label: t("checkout.confirm.rows.game"), value: product.name[locale] },
          { label: t("checkout.confirm.rows.item"), value: itemLabel ?? "–" },
          ...(accountLabel
            ? [{ label: t("checkout.confirm.rows.account"), value: accountLabel }]
            : []),
          { label: t("checkout.confirm.rows.method"), value: methodName ?? "–" },
          { label: t("checkout.confirm.rows.whatsapp"), value: waNorm ? `+${waNorm}` : "–" },
        ]}
        total={total}
        terms={product.terms[locale]}
        needsAgreement={product.delivery === "MANUAL" || check.status !== "FOUND"}
        agreed={agreed}
        submit={submit}
        updatedTotal={updatedTotal}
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

function ContactFields({
  wa,
  email,
  waError,
  emailError,
  locale,
  onWa,
  onEmail,
  onWaBlur,
  onEmailBlur,
}: {
  wa: string;
  email: string;
  waError: boolean;
  emailError: boolean;
  locale: Locale;
  onWa: (v: string) => void;
  onEmail: (v: string) => void;
  onWaBlur: () => void;
  onEmailBlur: () => void;
}) {
  const t = createTranslator(locale);
  return (
    <div className="grid grid-cols-2 gap-3 max-[600px]:grid-cols-1">
      <TextField
        id="wa"
        label={t("checkout.contact.whatsapp")}
        required
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        value={wa}
        placeholder={t("checkout.contact.whatsappPlaceholder")}
        hint={t("checkout.contact.whatsappHint")}
        error={waError ? t("checkout.contact.whatsappError") : undefined}
        onChange={(e) => onWa(e.target.value)}
        onBlur={onWaBlur}
      />
      <TextField
        id="email"
        label={t("checkout.contact.email")}
        type="email"
        inputMode="email"
        autoComplete="email"
        value={email}
        placeholder={t("checkout.contact.emailPlaceholder")}
        error={emailError ? t("checkout.contact.emailError") : undefined}
        onChange={(e) => onEmail(e.target.value)}
        onBlur={onEmailBlur}
      />
    </div>
  );
}
