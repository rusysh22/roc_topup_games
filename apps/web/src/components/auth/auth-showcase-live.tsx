"use client";

import { ArrowRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Marquee } from "@/components/ui/marquee";
import { Tag } from "@/components/ui/tag";
import { cx } from "@/lib/cx";

/** Satu game di showcase login; `hook` & `href` sudah disiapkan server (teks terjemahan). */
export type ShowcaseGame = {
  slug: string;
  name: string;
  coverUrl: string;
  href: Route;
  hook: string;
};

const ROTATE_MS = 3600;

/** Indeks game yang sedang "bicara"; berhenti saat reduced motion. */
function useRotation(count: number): number {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [count]);
  return count > 0 ? index % count : 0;
}

/** Balon chat: sampul kecil + nama game + kalimat ajakan + CTA. Diganti tiap putaran (key). */
function HookBubble({
  game,
  cta,
  className,
}: {
  game: ShowcaseGame;
  cta: string;
  className?: string;
}) {
  return (
    <Link
      key={game.slug}
      href={game.href}
      data-testid="auth-hook"
      className={cx(
        "chat-bubble-in group relative flex items-center gap-3 border border-volt bg-carbon p-2.5 pr-3",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- media lokal /api/media */}
      <img
        src={game.coverUrl}
        alt=""
        className="chamfer-cover aspect-square w-10 flex-none border border-steel object-cover"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] font-semibold text-volt">{game.name}</span>
        <span className="block text-[13px] leading-snug text-bone [overflow-wrap:anywhere]">
          {game.hook}
        </span>
      </span>
      <span className="chamfer-btn hidden flex-none items-center gap-1 bg-volt-tint px-2.5 py-1.5 text-[12px] font-semibold text-volt min-[420px]:inline-flex">
        {cta}
        <ArrowRight
          aria-hidden="true"
          className="size-3.5 transition group-hover:translate-x-0.5"
        />
      </span>
      <span aria-hidden="true" className="chat-bubble-tail border-volt" />
    </Link>
  );
}

/**
 * Panel desktop: daftar game populer berjalan (marquee, bisa diklik) + balon chat bergantian
 * berisi nama game & kalimat ajakan top up yang berbeda-beda (feedback klien R12).
 */
export function AuthGamesTicker({
  games,
  label,
  cta,
}: {
  games: ShowcaseGame[];
  label: string;
  cta: string;
}) {
  const index = useRotation(games.length);
  const game = games[index];
  if (!game) return null;
  return (
    <div data-testid="auth-games">
      <p className="t-micro text-fog">{label}</p>
      <div aria-live="polite" className="mt-2.5 pb-3">
        <HookBubble key={game.slug} game={game} cta={cta} className="max-w-[420px]" />
      </div>
      <Marquee
        minItems={10}
        secondsPerItem={2.6}
        label={label}
        items={games.map((g, i) => ({
          key: g.slug,
          node: (
            <Link href={g.href} className="block pr-2" title={g.name}>
              {/* eslint-disable-next-line @next/next/no-img-element -- media lokal /api/media */}
              <img
                src={g.coverUrl}
                alt={g.name}
                loading="lazy"
                className={cx(
                  "chamfer-cover aspect-[3/4] w-[72px] border object-cover transition",
                  i === index ? "border-volt" : "border-steel opacity-80",
                )}
              />
            </Link>
          ),
        }))}
      />
    </div>
  );
}

/**
 * Latar login versi HP (≤900px; panel kiri desktop disembunyikan di sana) — R12 rev: tidak
 * membuat bingkai tambahan. Sampul game bergantian dibuat buram sebagai latar bagian atas kartu
 * form (memudar ke warna kartu, tanpa garis grid), di atasnya tag kotak + balon ajakan yang
 * warnanya ikut berganti supaya halaman masuk tidak monoton walau warna utamanya tetap ungu.
 */
export function AuthMobileBanner({
  games,
  tag,
  cta,
}: {
  games: ShowcaseGame[];
  tag: string;
  cta: string;
}) {
  const index = useRotation(games.length);
  const game = games[index];
  return (
    <div data-testid="auth-mobile-banner" className="min-[901px]:hidden">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-[300px] overflow-hidden">
        {games.map((g, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- media lokal /api/media
          <img
            key={g.slug}
            src={g.coverUrl}
            alt=""
            loading={i === 0 ? "eager" : "lazy"}
            className={cx(
              "absolute inset-0 size-full scale-125 object-cover blur-[10px] transition-opacity duration-1000",
              i === index ? "opacity-100" : "opacity-0",
            )}
          />
        ))}
        <div className="auth-banner-shade absolute inset-0" />
      </div>
      <div className="px-5 pt-5">
        <Tag tone="peach">{tag}</Tag>
        {game ? (
          <div aria-live="polite" className="mt-3">
            <HookBubble key={game.slug} game={game} cta={cta} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
