import { Building2, Clock, Gem, Star, User, Zap } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { isLocale } from "@/i18n/config";

export const metadata: Metadata = {
  title: "Opsi pemisah teks (dev)",
  robots: { index: false, follow: false },
};

/**
 * /dev/separators — perbandingan opsi pengganti "·" dan "—" (feedback klien R9 poin 5).
 * Halaman kerja internal (tidak ada di produksi); data contoh, bukan data toko.
 */
const SAMPLE = {
  publisher: "Moonton",
  speed: "Otomatis ±1 menit",
  rating: "4,6",
  reviews: "16",
  catCount: "16 nominal",
  catFrom: "Rp 3.600",
  buyer: "Pu***2",
  game: "Arena Legends",
  item: "172 Diamond",
  ago: "16 jam lalu",
};

function Card({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section className="border border-steel bg-carbon p-5">
      <h2 className="t-h3">{title}</h2>
      <p className="mb-4 text-[13px] text-fog">{note}</p>
      <div className="flex flex-col gap-5">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="t-micro mb-1.5 text-ash">{label}</p>
      {children}
    </div>
  );
}

const ic = { size: 14, strokeWidth: 2, "aria-hidden": true } as const;

export default async function SeparatorsPage({ params }: { params: Promise<{ locale: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const s = SAMPLE;

  return (
    <main className="mx-auto grid max-w-[1200px] gap-4 px-4 py-8 min-[900px]:grid-cols-2">
      <div className="min-[900px]:col-span-2">
        <h1 className="t-h1">Opsi pengganti tanda pemisah</h1>
        <p className="text-fog">Sekarang: Moonton · Otomatis ±1 menit · bintang 4,6 (16)</p>
      </div>

      <Card
        title="A. Ikon per informasi"
        note="Tiap info diawali ikon kecil berwarna, jarak lega tanpa tanda pemisah."
      >
        <Row label="Header produk">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px]">
            <span className="inline-flex items-center gap-1.5 text-fog">
              <Building2 {...ic} />
              {s.publisher}
            </span>
            <span className="inline-flex items-center gap-1.5 text-info">
              <Zap {...ic} />
              {s.speed}
            </span>
            <span className="inline-flex items-center gap-1.5 text-gold">
              <Star {...ic} fill="currentColor" />
              {s.rating} <span className="text-fog">({s.reviews})</span>
            </span>
          </p>
        </Row>
        <Row label="Kartu kategori">
          <p className="flex flex-wrap gap-x-3 text-[12px] text-fog">
            <span className="inline-flex items-center gap-1">
              <Gem {...ic} size={12} />
              {s.catCount}
            </span>
            <span>
              mulai <b className="text-bone">{s.catFrom}</b>
            </span>
          </p>
        </Row>
        <Row label="Transaksi terbaru">
          <p className="flex flex-wrap items-center gap-x-3 text-[13px]">
            <span className="inline-flex items-center gap-1 font-semibold">
              <User {...ic} />
              {s.buyer}
            </span>
            <span>{s.game}</span>
            <span className="inline-flex items-center gap-1 text-volt">
              <Gem {...ic} />
              {s.item}
            </span>
            <span className="ml-auto inline-flex items-center gap-1 text-fog">
              <Clock {...ic} />
              {s.ago}
            </span>
          </p>
        </Row>
      </Card>

      <Card
        title="B. Chip kotak"
        note="Tiap info jadi chip bertepi tipis (tanpa pill). Paling terstruktur, sedikit lebih ramai."
      >
        <Row label="Header produk">
          <p className="flex flex-wrap gap-1.5 text-[13px]">
            <span className="border border-steel px-2 py-0.5 text-fog">{s.publisher}</span>
            <span className="border border-info/50 bg-info-tint px-2 py-0.5 text-info">
              {s.speed}
            </span>
            <span className="border border-gold/50 bg-gold-tint px-2 py-0.5 text-gold">
              <Star {...ic} size={12} fill="currentColor" className="inline" /> {s.rating} (
              {s.reviews})
            </span>
          </p>
        </Row>
        <Row label="Kartu kategori">
          <p className="flex flex-wrap gap-1.5 text-[11px]">
            <span className="border border-steel px-1.5 text-fog">{s.catCount}</span>
            <span className="border border-success/50 bg-success-tint px-1.5 text-success">
              mulai {s.catFrom}
            </span>
          </p>
        </Row>
        <Row label="Transaksi terbaru">
          <p className="flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className="font-semibold">{s.buyer}</span>
            <span className="border border-steel px-1.5">{s.game}</span>
            <span className="border border-volt/50 bg-volt-tint px-1.5 text-volt">{s.item}</span>
            <span className="ml-auto text-fog">{s.ago}</span>
          </p>
        </Row>
      </Card>

      <Card
        title="C. Susun bertingkat"
        note="Info utama besar, info pendukung baris kedua lebih kecil. Paling bersih, butuh tinggi lebih."
      >
        <Row label="Header produk">
          <div className="grid grid-cols-3 gap-3 text-[14px]">
            <div>
              <p className="text-[11px] text-ash uppercase">Developer</p>
              <p className="font-semibold">{s.publisher}</p>
            </div>
            <div>
              <p className="text-[11px] text-ash uppercase">Proses</p>
              <p className="font-semibold text-info">{s.speed}</p>
            </div>
            <div>
              <p className="text-[11px] text-ash uppercase">Rating</p>
              <p className="font-semibold text-gold">
                <Star {...ic} size={12} fill="currentColor" className="inline" /> {s.rating}{" "}
                <span className="font-normal text-fog">({s.reviews})</span>
              </p>
            </div>
          </div>
        </Row>
        <Row label="Kartu kategori">
          <div className="text-[12px] leading-4">
            <p className="text-fog">{s.catCount}</p>
            <p>
              mulai <b>{s.catFrom}</b>
            </p>
          </div>
        </Row>
        <Row label="Transaksi terbaru">
          <div className="flex items-center justify-between text-[13px]">
            <div>
              <p className="font-semibold">
                {s.buyer} <span className="font-normal text-volt">{s.item}</span>
              </p>
              <p className="text-[12px] text-fog">{s.game}</p>
            </div>
            <span className="text-[12px] text-fog">{s.ago}</span>
          </div>
        </Row>
      </Card>

      <Card
        title="D. Garis pembatas tipis"
        note="Pemisah berupa garis vertikal 1px, bukan karakter. Paling dekat dengan tampilan sekarang."
      >
        <Row label="Header produk">
          <p className="flex flex-wrap items-center text-[14px] [&>span+span]:ml-3 [&>span+span]:border-l [&>span+span]:border-steel [&>span+span]:pl-3">
            <span className="text-fog">{s.publisher}</span>
            <span className="text-info">{s.speed}</span>
            <span className="text-gold">
              <Star {...ic} size={12} fill="currentColor" className="inline" /> {s.rating}{" "}
              <span className="text-fog">({s.reviews})</span>
            </span>
          </p>
        </Row>
        <Row label="Kartu kategori">
          <p className="flex text-[12px] text-fog [&>span+span]:ml-2 [&>span+span]:border-l [&>span+span]:border-steel [&>span+span]:pl-2">
            <span>{s.catCount}</span>
            <span>
              mulai <b className="text-bone">{s.catFrom}</b>
            </span>
          </p>
        </Row>
        <Row label="Transaksi terbaru">
          <p className="flex items-center text-[13px] [&>span+span]:ml-2.5 [&>span+span]:border-l [&>span+span]:border-steel [&>span+span]:pl-2.5">
            <span className="font-semibold">{s.buyer}</span>
            <span>{s.game}</span>
            <span className="text-volt">{s.item}</span>
            <span className="text-fog">{s.ago}</span>
          </p>
        </Row>
      </Card>
    </main>
  );
}
