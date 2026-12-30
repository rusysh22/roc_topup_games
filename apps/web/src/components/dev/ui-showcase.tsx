"use client";

/*
 * Halaman pengembang (non-production). Label section di sini sengaja memakai nama teknis
 * komponen & state dan tidak lewat kamus i18n: halaman ini bukan UI pengguna.
 * Teks DI DALAM komponen tetap contoh konten nyata dari kamus/fixture.
 */
import { CircleHelp, Inbox, Minus, Plus, SearchX } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Container } from "@/components/layout/container";
import { GameCard } from "@/components/store/game-card";
import { Button, ButtonLink, type ButtonVariant } from "@/components/ui/button";
import { CodeBadge } from "@/components/ui/code-badge";
import { CountUp } from "@/components/ui/count-up";
import { Countdown } from "@/components/ui/countdown";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { RollingNumber } from "@/components/ui/rolling-number";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Tag } from "@/components/ui/tag";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { products } from "@/fixtures/home";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { localePath } from "@/lib/routes";

function Section({
  id,
  title,
  note,
  children,
}: {
  id: string;
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="border-t border-steel py-8">
      <h2 id={`${id}-h`} className="t-h2">
        {title}
      </h2>
      {note ? <p className="mt-1 text-[13px] leading-5 text-fog">{note}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <p className="t-micro mb-2 text-fog">{children}</p>;
}

const SWATCHES = [
  ["void", "bg-void"],
  ["carbon", "bg-carbon"],
  ["graphite", "bg-graphite"],
  ["steel", "bg-steel"],
  ["ash", "bg-ash"],
  ["fog", "bg-fog"],
  ["bone", "bg-bone"],
  ["volt", "bg-volt"],
  ["volt-press", "bg-volt-press"],
  ["volt-tint", "bg-volt-tint"],
  ["peach", "bg-peach"],
  ["peach-tint", "bg-peach-tint"],
] as const;

const VARIANTS: ButtonVariant[] = ["primary", "secondary", "danger", "ghost"];

export function UiShowcase({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const toast = useToast();
  const [tab, setTab] = useState<"games" | "voucher" | "pulsa" | "live">("games");
  const [total, setTotal] = useState(22_070n);
  const [dialog, setDialog] = useState<null | "confirm" | "danger">(null);
  const [field, setField] = useState("");
  const games = products.filter((p) => p.category === "games").slice(0, 6);
  const [inFiveMinutes] = useState(() => new Date(Date.now() + 4 * 60_000 + 30_000).toISOString());

  return (
    <main>
      <Container className="py-10">
        <h1 className="t-h1">UI kit</h1>
        <p className="mt-1 text-fog">
          07_DESIGN_SYSTEM.md · 08_ANIMATION_SPEC.md · locale <b className="text-bone">{locale}</b>
        </p>

        <Section id="tokens" title="Tokens — warna & tipe">
          <div className="grid grid-cols-6 gap-3 max-[600px]:grid-cols-3">
            {SWATCHES.map(([name, cls]) => (
              <div key={name}>
                <div className={`h-12 border border-steel ${cls}`} />
                <p className="mt-1 text-[12px] text-fog">--{name}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 space-y-2">
            <p className="t-display">Display 38/44</p>
            <p className="t-h1">H1 28/36 Mobile Legends</p>
            <p className="t-h2">H2 20/28 Pilih nominal</p>
            <p className="t-h3">H3 16/24 Judul kartu</p>
            <p className="t-body">Body 15/24 — satu font untuk semua teks.</p>
            <p className="t-small text-fog">Small 13/20 — hint & meta.</p>
            <p className="t-micro">Micro 11/14 otomatis</p>
            <p className="t-num-xl">Rp 1.248.310</p>
            <p className="t-mono">8808 1234 5678 9012</p>
          </div>
        </Section>

        <Section
          id="button"
          title="Button"
          note="primary · secondary · danger · ghost × default / disabled / loading; ukuran sm·md·lg"
        >
          <div className="space-y-4">
            {VARIANTS.map((variant) => (
              <div key={variant} className="flex flex-wrap items-center gap-3">
                <span className="w-24 text-[13px] text-fog">{variant}</span>
                <Button variant={variant}>{t("common.retry")}</Button>
                <Button variant={variant} disabled>
                  {t("common.retry")}
                </Button>
                <Button variant={variant} loading loadingLabel={t("common.processing")}>
                  {t("common.retry")}
                </Button>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-3">
              <span className="w-24 text-[13px] text-fog">sizes</span>
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
              <Button variant="danger-solid">danger-solid</Button>
              <ButtonLink href={localePath(locale)} variant="secondary" size="sm">
                ButtonLink
              </ButtonLink>
            </div>
            <div className="max-w-sm">
              <Label>block + ready (C12)</Label>
              <Button block size="lg" ready>
                {t("common.retry")}
              </Button>
            </div>
          </div>
        </Section>

        <Section
          id="textfield"
          title="TextField"
          note="default · fokus · checking (C3) · error (C5) · disabled · suffix"
        >
          <div className="grid grid-cols-2 gap-6 max-[600px]:grid-cols-1">
            <TextField
              label="User ID"
              required
              inputMode="numeric"
              placeholder="12345678"
              hint="Buka profil di game, User ID ada di bawah nama."
              value={field}
              onChange={(e) => setField(e.target.value)}
              suffix={
                <button
                  type="button"
                  aria-label="Bantuan"
                  className="grid h-full w-11 place-items-center text-fog hover:text-bone"
                >
                  <CircleHelp size={18} strokeWidth={1.5} aria-hidden="true" />
                </button>
              }
            />
            <TextField label="Zone ID" placeholder="1234" checking hint="Mengecek ID…" />
            <TextField
              label="User ID"
              defaultValue="00000000"
              error="ID tidak ditemukan. Periksa User ID dan Zone ID."
            />
            <TextField label="Nomor WhatsApp" disabled placeholder="08xxxxxxxxxx" />
          </div>
        </Section>

        <Section
          id="tabs"
          title="SegmentedTabs"
          note="aktif · hover · disabled · keyboard ←/→ (H8)"
        >
          <SegmentedTabs
            idBase="dev-tabs"
            label="Contoh tab"
            value={tab}
            onValueChange={setTab}
            items={[
              { value: "games", label: t("category.games") },
              { value: "voucher", label: t("category.voucher") },
              { value: "pulsa", label: t("category.pulsa") },
              { value: "live", label: t("category.live"), disabled: true },
            ]}
          />
          <div id="dev-tabs-panel" role="tabpanel" className="mt-3 text-[13px] text-fog">
            value = {tab}
          </div>
        </Section>

        <Section id="tag" title="Tag">
          <div className="flex flex-wrap items-center gap-3">
            <Tag tone="peach">{t("home.flashSale")}</Tag>
            <Tag tone="volt">Termurah</Tag>
            <Tag tone="fog">Otomatis</Tag>
            <Tag tone="bone">Manual</Tag>
            <span className="bg-steel p-2">
              <Tag tone="solid">ID</Tag>
            </span>
          </div>
        </Section>

        <Section
          id="numbers"
          title="RollingNumber · CountUp · Countdown"
          note="C8 / H9 / H3 — sel digit tetap 0,62em (D-013)"
        >
          <div className="grid grid-cols-3 gap-6 max-[960px]:grid-cols-1">
            <div>
              <Label>RollingNumber (money)</Label>
              <p className="t-num-xl">
                <RollingNumber value={total} locale={locale} format="money" />
              </p>
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label="-2.000"
                  onClick={() => setTotal((v) => (v > 2000n ? v - 2000n : 0n))}
                >
                  <Minus size={16} aria-hidden="true" />
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label="+23.590"
                  onClick={() => setTotal((v) => v + 23_590n)}
                >
                  <Plus size={16} aria-hidden="true" />
                </Button>
              </div>
            </div>
            <div>
              <Label>CountUp</Label>
              <p className="t-num-xl">
                <CountUp value={1_248_310} locale={locale} />
              </p>
            </div>
            <div className="space-y-4">
              <div>
                <Label>Countdown — normal</Label>
                <Countdown
                  deadline={{ endOfDay: "Asia/Jakarta" }}
                  locale={locale}
                  label={t("home.endsIn")}
                />
              </div>
              <div>
                <Label>Countdown — &lt; 5 menit (peach)</Label>
                <Countdown
                  deadline={{ at: inFiveMinutes }}
                  locale={locale}
                  label={t("home.endsIn")}
                  size="lg"
                />
              </div>
            </div>
          </div>
        </Section>

        <Section id="code" title="CodeBadge" note="P3 — salin → Tersalin 1,5 dtk">
          <div className="grid max-w-xl gap-4">
            <CodeBadge code="8808 1234 5678 9012" label="Nomor Virtual Account" locale={locale} />
            <CodeBadge code="RD-20261211-7F3K9Q" label="Invoice" locale={locale} />
          </div>
        </Section>

        <Section
          id="dialog-toast"
          title="Dialog · Toast"
          note="C16 · G6 — Esc / klik overlay menutup; toast berhenti saat di-hover"
        >
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => setDialog("confirm")}>
              Dialog
            </Button>
            <Button variant="danger" onClick={() => setDialog("danger")}>
              Dialog bahaya
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                toast({ tone: "success", title: "Promo dipakai", description: "Potong Rp 2.000." })
              }
            >
              Toast sukses
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                toast({
                  tone: "error",
                  title: "Kode tidak berlaku",
                  description: "Kode sudah habis atau kedaluwarsa.",
                })
              }
            >
              Toast error
            </Button>
            <Button
              variant="secondary"
              onClick={() => toast({ tone: "info", title: "Pesanan sedang diproses" })}
            >
              Toast info
            </Button>
          </div>
          <Dialog
            open={dialog === "confirm"}
            onClose={() => setDialog(null)}
            title="Lanjutkan pembayaran?"
            description="Harga dikunci 15 menit setelah pesanan dibuat."
            closeLabel={t("common.close")}
            footer={
              <>
                <Button variant="secondary" onClick={() => setDialog(null)}>
                  {t("common.close")}
                </Button>
                <Button onClick={() => setDialog(null)}>Bayar</Button>
              </>
            }
          />
          <Dialog
            open={dialog === "danger"}
            onClose={() => setDialog(null)}
            title="Batalkan pesanan?"
            description="Pesanan yang dibatalkan tidak bisa dipulihkan."
            closeLabel={t("common.close")}
            footer={
              <>
                <Button variant="secondary" onClick={() => setDialog(null)}>
                  {t("common.close")}
                </Button>
                <Button variant="danger-solid" onClick={() => setDialog(null)}>
                  Batalkan
                </Button>
              </>
            }
          />
        </Section>

        <Section id="skeleton-empty" title="Skeleton · EmptyState" note="G7">
          <div className="grid grid-cols-2 gap-6 max-[600px]:grid-cols-1">
            <div className="grid grid-cols-3 gap-3">
              {[0, 1, 2].map((i) => (
                <div key={i}>
                  <Skeleton className="aspect-[3/4]" />
                  <Skeleton className="mt-2.5 h-4 w-3/4" />
                  <Skeleton className="mt-1.5 h-3 w-1/2" />
                </div>
              ))}
            </div>
            <div className="grid gap-4">
              <EmptyState
                icon={SearchX}
                title="Game tidak ditemukan"
                description="Coba kata kunci lain, mis. nama publisher."
                action={
                  <Button variant="secondary" size="sm">
                    Lihat semua game
                  </Button>
                }
              />
              <EmptyState icon={Inbox} title="Belum ada pesanan" />
            </div>
          </div>
        </Section>

        <Section id="gamecard" title="GameCard" note="H5 stagger · H6 hover · H7 tap">
          <div className="grid grid-cols-6 gap-4 max-[960px]:grid-cols-4 max-[600px]:grid-cols-3">
            {games.map((product, index) => (
              <GameCard key={product.slug} product={product} locale={locale} index={index} />
            ))}
          </div>
        </Section>
      </Container>
    </main>
  );
}
