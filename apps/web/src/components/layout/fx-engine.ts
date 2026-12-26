/**
 * Mesin efek musiman interaktif (feedback Maple R8, lanjutan D-048). Satu <canvas> `fixed`
 * dengan `pointer-events: none` — tidak pernah menghalangi klik. Kursor/jari ikut dibaca dari
 * `window` (pasif):
 *
 * - christmas: salju turun & menyibak dari kursor; salju MENUMPUK di atas kartu (`TOPPER_SEL`),
 *   tumpukan tumbuh saat butiran jatuh dan tersapu saat kursor lewat.
 * - sakura: kelopak melayang tertiup "angin" gerakan kursor, sempat hinggap di atas kartu.
 * - newyear: konfeti + kembang api otomatis & saat klik area kosong; konfeti hinggap di kartu.
 * - ramadan: bintang berkelip + lentera naik pelan; tepi kartu berpendar emas dekat kursor.
 * - neon: cahaya & jejak neon mengikuti kursor; tepi kartu berpendar ungu dekat kursor.
 *
 * Warna dibaca dari token CSS (tidak ada hex di sini). Jeda saat tab tersembunyi, jumlah
 * partikel menyesuaikan luas layar & perangkat sentuh. `prefers-reduced-motion` → tidak dimulai.
 */
import type { StoreEffect } from "@/lib/store-effects";

export type FxKind = Exclude<StoreEffect, "none">;

/**
 * Elemen yang mendapat tumpukan salju / kelopak / pendar tepi. Feedback R11: hanya FRAME statis
 * (hero, bingkai section, panel) yang ditandai `data-fx-top` — bukan kartu yang bergerak
 * (marquee) atau bisa diklik.
 */
export const TOPPER_SEL = "[data-fx-top]";

type Palette = {
  snow: string;
  pile: string;
  pileEdge: string;
  petal: string;
  volt: string;
  gold: string;
  peach: string;
  teal: string;
  pink: string;
};

type Flake = {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  ph: number;
  amp: number;
  a: number;
  rot: number;
  vr: number;
  c: number;
};
type Rest = { x: number; dy: number; r: number; rot: number; c: number; born: number };
type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  c: string;
  trail: boolean;
};
type Rocket = { x: number; y: number; ty: number; vy: number; c: string };
type Lantern = { x: number; y: number; vy: number; ph: number; s: number };
type Star = { x: number; y: number; r: number; ph: number; sp: number };

type Top = {
  el: Element;
  left: number;
  top: number;
  width: number;
  height: number;
  /** Tinggi salju per kolom (4px). */
  h: Float32Array;
  rest: Rest[];
};

const COL = 4;

function readPalette(): Palette {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string, fb: string) => s.getPropertyValue(n).trim() || fb;
  return {
    snow: v("--fx-snow", "white"),
    pile: v("--fx-pile", "white"),
    pileEdge: v("--fx-pile-edge", "transparent"),
    petal: v("--fx-petal", "pink"),
    volt: v("--volt", "violet"),
    gold: v("--gold", "gold"),
    peach: v("--peach", "salmon"),
    teal: v("--teal", "teal"),
    pink: v("--pink", "pink"),
  };
}

/** Pseudo-acak deterministik per seed (profil tumpukan tetap per kartu). */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const INTERACTIVE = "a,button,input,select,textarea,label,summary,[role=button],[role=tab],dialog";

export function startFx(canvas: HTMLCanvasElement, kind: FxKind): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const dprCap = coarse ? 1.5 : 2;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let pal = readPalette();
  let raf = 0;
  let running = true;
  let last = performance.now();
  const ptr = { x: -9999, y: -9999, vx: 0, vy: 0, active: false, moved: 0 };
  const trail: { x: number; y: number; t: number }[] = [];

  const flakes: Flake[] = [];
  const puffs: Flake[] = [];
  const sparks: Spark[] = [];
  const rockets: Rocket[] = [];
  const lanterns: Lantern[] = [];
  const stars: Star[] = [];
  let tops: Top[] = [];
  const topCache = new WeakMap<Element, Top>();
  let nextFirework = performance.now() + 1500;
  let occludeTop = 0;
  let occludeBottom = Infinity;

  const confettiColors = () => [pal.volt, pal.gold, pal.peach, pal.teal, pal.pink];

  function resize() {
    dpr = Math.min(dprCap, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
  }

  function count(base: number, min: number, max: number) {
    const n = Math.round((W * H) / base) * (coarse ? 0.6 : 1);
    return Math.max(min, Math.min(max, n));
  }

  function newFlake(top = false): Flake {
    const big = kind === "christmas" ? Math.random() : Math.random() * 0.8;
    const r =
      kind === "christmas"
        ? 1.2 + big * big * 3.2
        : kind === "sakura"
          ? 4 + Math.random() * 4
          : 3 + Math.random() * 3;
    return {
      x: Math.random() * W,
      y: top ? -10 - Math.random() * 40 : Math.random() * H,
      r,
      vy:
        kind === "christmas"
          ? 0.25 + r * 0.17
          : kind === "sakura"
            ? 0.45 + Math.random() * 0.5
            : 0.7 + Math.random() * 0.9,
      vx: 0,
      ph: Math.random() * Math.PI * 2,
      amp: kind === "christmas" ? 0.25 + Math.random() * 0.45 : 0.6 + Math.random() * 0.8,
      a: kind === "christmas" ? 0.45 + big * 0.5 : 0.85,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.06,
      c: Math.floor(Math.random() * 5),
    };
  }

  function seed() {
    flakes.length = 0;
    lanterns.length = 0;
    stars.length = 0;
    if (kind === "christmas")
      for (let i = 0, n = count(24000, 22, 72); i < n; i++) flakes.push(newFlake());
    if (kind === "sakura")
      for (let i = 0, n = count(60000, 10, 26); i < n; i++) flakes.push(newFlake());
    if (kind === "newyear")
      for (let i = 0, n = count(50000, 12, 32); i < n; i++) flakes.push(newFlake());
    if (kind === "ramadan") {
      for (let i = 0, n = count(16000, 30, 90); i < n; i++)
        stars.push({
          x: Math.random() * W,
          y: Math.random() * H * 0.9,
          r: 0.6 + Math.random() * 1.6,
          ph: Math.random() * 6.28,
          sp: 0.6 + Math.random() * 1.4,
        });
      for (let i = 0, n = coarse ? 4 : 7; i < n; i++)
        lanterns.push({
          x: Math.random() * W,
          y: H * (0.3 + Math.random() * 0.8),
          vy: 0.12 + Math.random() * 0.18,
          ph: Math.random() * 6.28,
          s: 0.7 + Math.random() * 0.6,
        });
    }
  }

  // ------------------------------------------------------------ target tumpukan
  function refreshTops() {
    const header = document.querySelector("header");
    const hb = header?.getBoundingClientRect();
    occludeTop = hb && getComputedStyle(header!).position !== "static" ? Math.max(0, hb.bottom) : 0;
    const bar = document.querySelector<HTMLElement>("[data-testid=mobile-bar]");
    const br = bar && bar.offsetParent !== null ? bar.getBoundingClientRect() : null;
    occludeBottom = br && br.height > 0 ? br.top : Infinity;

    const list: Top[] = [];
    document.querySelectorAll(TOPPER_SEL).forEach((el, i) => {
      if (el.closest("dialog") || el.closest("[data-marquee]")) return;
      const r = el.getBoundingClientRect();
      if (r.width < 64 || r.height < 28) return;
      if (r.bottom < -40 || r.top > H + 40) return;
      let t = topCache.get(el);
      const cols = Math.max(2, Math.ceil(r.width / COL) + 1);
      if (!t || t.h.length !== cols) {
        const h = new Float32Array(cols);
        if (kind === "christmas") {
          // Profil awal bergelombang (benjolan lebar berbeda), seperti salju yang sudah turun.
          const s = i * 13.7 + r.width;
          for (let c = 0; c < cols; c++) {
            const x = c / cols;
            h[c] =
              2.2 +
              1.6 * Math.sin(x * 9 + hash(s) * 6) +
              1.1 * Math.sin(x * 23 + hash(s + 1) * 6) +
              0.8 * hash(s + c * 0.37);
            h[c] = Math.max(0.6, h[c]!);
          }
          // Ujung kiri/kanan menipis.
          for (let c = 0; c < Math.min(4, cols); c++) {
            h[c] = h[c]! * ((c + 1) / 5);
            h[cols - 1 - c] = h[cols - 1 - c]! * ((c + 1) / 5);
          }
        }
        t = {
          el,
          left: r.left,
          top: r.top,
          width: r.width,
          height: r.height,
          h,
          rest: t?.rest ?? [],
        };
        topCache.set(el, t);
      }
      t.left = r.left;
      t.top = r.top;
      t.width = r.width;
      t.height = r.height;
      list.push(t);
    });
    tops = list;
  }

  const maxPile = coarse ? 7 : 10;
  function surface(t: Top, x: number): number {
    const c = Math.floor((x - t.left) / COL);
    return t.top - (t.h[c] ?? 0);
  }
  function addSnow(t: Top, x: number, amount: number) {
    const c = Math.round((x - t.left) / COL);
    for (let d = -3; d <= 3; d++) {
      const k = c + d;
      if (k < 1 || k >= t.h.length - 1) continue;
      t.h[k] = Math.min(maxPile, t.h[k]! + amount * (1 - Math.abs(d) / 4));
    }
  }
  function visibleTop(t: Top) {
    return t.top > occludeTop + 2 && t.top < occludeBottom - 2 && t.top > 0 && t.top < H;
  }
  /** Lebar efektif: berhenti sebelum potongan chamfer kanan-atas. */
  const usable = (t: Top) => t.width - 14;

  // ------------------------------------------------------------ input
  function onMove(e: PointerEvent) {
    const dx = e.clientX - ptr.x;
    const dy = e.clientY - ptr.y;
    if (ptr.active) {
      ptr.vx = ptr.vx * 0.5 + dx * 0.5;
      ptr.vy = ptr.vy * 0.5 + dy * 0.5;
    }
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    ptr.active = true;
    ptr.moved = performance.now();
    trail.push({ x: ptr.x, y: ptr.y, t: ptr.moved });
    if (trail.length > 24) trail.shift();
  }
  function onUp(e: PointerEvent) {
    // Jari diangkat: efek kursor dilepas pelan agar tidak "menempel" di posisi terakhir.
    if (e.pointerType === "touch") window.setTimeout(onLeave, 350);
  }
  function onLeave() {
    ptr.active = false;
    ptr.x = ptr.y = -9999;
  }
  function onDown(e: PointerEvent) {
    onMove(e);
    const target = e.target as Element | null;
    if (target?.closest?.(INTERACTIVE)) return;
    if (kind === "newyear") burst(e.clientX, e.clientY, 46);
    if (kind === "christmas" || kind === "sakura") gust(e.clientX, e.clientY);
    if (kind === "ramadan" || kind === "neon") sparkle(e.clientX, e.clientY);
  }

  function gust(x: number, y: number) {
    for (const f of flakes) {
      const dx = f.x - x;
      const dy = f.y - y;
      const d = Math.hypot(dx, dy);
      if (d < 180 && d > 0) {
        const k = (1 - d / 180) * 5;
        f.vx += (dx / d) * k;
        f.y += (dy / d) * k * 0.5;
      }
    }
  }
  function sparkle(x: number, y: number) {
    const col = kind === "ramadan" ? pal.gold : pal.volt;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const sp = 1 + Math.random() * 2.2;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0,
        max: 40 + Math.random() * 20,
        c: col,
        trail: false,
      });
    }
  }
  function burst(x: number, y: number, n: number) {
    const cs = confettiColors();
    const c = cs[Math.floor(Math.random() * cs.length)] ?? pal.volt;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
      const sp = 1.6 + Math.random() * 3.2;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0,
        max: 55 + Math.random() * 35,
        c: Math.random() < 0.25 ? pal.gold : c,
        trail: true,
      });
    }
  }

  // ------------------------------------------------------------ gambar bentuk
  function drawPetal(x: number, y: number, r: number, rot: number, alpha: number) {
    ctx!.save();
    ctx!.translate(x, y);
    ctx!.rotate(rot);
    ctx!.globalAlpha = alpha;
    ctx!.fillStyle = pal.petal;
    ctx!.beginPath();
    ctx!.moveTo(0, -r);
    ctx!.bezierCurveTo(r * 0.9, -r * 0.6, r * 0.7, r * 0.7, 0, r);
    ctx!.bezierCurveTo(-r * 0.7, r * 0.7, -r * 0.9, -r * 0.6, 0, -r);
    ctx!.fill();
    ctx!.restore();
  }
  function drawConfetti(x: number, y: number, r: number, rot: number, c: number, alpha: number) {
    ctx!.save();
    ctx!.translate(x, y);
    ctx!.rotate(rot);
    ctx!.globalAlpha = alpha;
    ctx!.fillStyle = confettiColors()[c % 5] ?? pal.volt;
    ctx!.fillRect(-r, -r * 0.35, r * 2, r * 0.7 * Math.max(0.25, Math.abs(Math.cos(rot * 2))));
    ctx!.restore();
  }
  function drawLantern(l: Lantern, t: number) {
    const s = l.s;
    const x = l.x + Math.sin(t * 0.0006 + l.ph) * 10;
    ctx!.save();
    ctx!.translate(x, l.y);
    const g = ctx!.createRadialGradient(0, 0, 0, 0, 0, 34 * s);
    g.addColorStop(0, pal.gold);
    g.addColorStop(1, "transparent");
    ctx!.globalAlpha = 0.22;
    ctx!.fillStyle = g;
    ctx!.beginPath();
    ctx!.arc(0, 0, 34 * s, 0, Math.PI * 2);
    ctx!.fill();
    ctx!.globalAlpha = 0.85;
    ctx!.strokeStyle = pal.gold;
    ctx!.lineWidth = 1.4;
    ctx!.beginPath();
    ctx!.moveTo(-7 * s, -10 * s);
    ctx!.lineTo(7 * s, -10 * s);
    ctx!.lineTo(10 * s, 0);
    ctx!.lineTo(7 * s, 10 * s);
    ctx!.lineTo(-7 * s, 10 * s);
    ctx!.lineTo(-10 * s, 0);
    ctx!.closePath();
    ctx!.moveTo(0, -10 * s);
    ctx!.lineTo(0, -16 * s);
    ctx!.moveTo(-10 * s, 0);
    ctx!.lineTo(10 * s, 0);
    ctx!.stroke();
    ctx!.restore();
  }

  // ------------------------------------------------------------ langkah per frame
  function stepFalling(dt: number, t: number) {
    const wind = Math.sin(t * 0.00023) * (kind === "christmas" ? 0.25 : 0.6);
    const R = coarse ? 80 : 110;
    for (const f of flakes) {
      const py = f.y;
      // Menyibak dari kursor + ikut terseret gerakan kursor.
      if (ptr.active) {
        const dx = f.x - ptr.x;
        const dy = f.y - ptr.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < R * R && d2 > 1) {
          const d = Math.sqrt(d2);
          const k = (1 - d / R) * 1.6;
          f.vx += (dx / d) * k + ptr.vx * 0.012;
          f.y += (dy / d) * k * 0.6;
        }
      }
      f.vx *= 0.94;
      f.x += (Math.sin(t * 0.0012 + f.ph) * f.amp + wind + f.vx) * dt;
      f.y += f.vy * dt;
      f.rot += f.vr * dt + f.vx * 0.01;

      // Hinggap di kartu.
      for (const tp of tops) {
        if (!visibleTop(tp) || f.x < tp.left + 2 || f.x > tp.left + usable(tp)) continue;
        const sy = kind === "christmas" ? surface(tp, f.x) : tp.top;
        if (py <= sy && f.y >= sy) {
          if (kind === "christmas") addSnow(tp, f.x, f.r * 0.32);
          else if (tp.rest.length < 14)
            tp.rest.push({ x: f.x - tp.left, dy: 0, r: f.r, rot: f.rot, c: f.c, born: t });
          Object.assign(f, newFlake(true));
          break;
        }
      }
      if (f.y > H + 12 || f.x < -30 || f.x > W + 30) Object.assign(f, newFlake(true));
    }
  }

  function brushTops(t: number) {
    if (!ptr.active || t - ptr.moved > 120) return;
    const speed = Math.hypot(ptr.vx, ptr.vy);
    if (speed < 1.5) return;
    for (const tp of tops) {
      if (!visibleTop(tp)) continue;
      if (ptr.x < tp.left || ptr.x > tp.left + usable(tp)) continue;
      const sy = kind === "christmas" ? surface(tp, ptr.x) : tp.top;
      if (ptr.y < sy - 18 || ptr.y > tp.top + 8) continue;
      if (kind === "christmas") {
        const c = Math.round((ptr.x - tp.left) / COL);
        let removed = 0;
        for (let d = -5; d <= 5; d++) {
          const k = c + d;
          if (k < 0 || k >= tp.h.length) continue;
          const take = tp.h[k]! * 0.35 * (1 - Math.abs(d) / 6);
          tp.h[k] = tp.h[k]! - take;
          removed += take;
        }
        for (let i = 0; i < Math.min(6, Math.ceil(removed)); i++)
          puffs.push({
            ...newFlake(),
            x: ptr.x + (Math.random() - 0.5) * 16,
            y: tp.top - 4,
            vx: ptr.vx * 0.25 + (Math.random() - 0.5) * 2,
            vy: -1.2 - Math.random() * 1.6,
            a: 0.9,
          });
      } else {
        const lx = ptr.x - tp.left;
        tp.rest = tp.rest.filter((r) => {
          if (Math.abs(r.x - lx) > 28) return true;
          const f = newFlake();
          Object.assign(f, {
            x: tp.left + r.x,
            y: tp.top - 2,
            vx: ptr.vx * 0.35,
            vy: -0.6,
            r: r.r,
            c: r.c,
            rot: r.rot,
          });
          puffs.push(f);
          return false;
        });
      }
    }
  }

  /**
   * Salju yang sudah menumpuk sesekali RUNTUH (R11): gumpalan kecil lepas dari kolom yang tebal
   * atau meluncur dari ujung frame, lalu jatuh ke bawah.
   */
  function shedPiles(dt: number) {
    for (const tp of tops) {
      if (!visibleTop(tp) || Math.random() > 0.018 * dt) continue;
      const end = Math.max(2, Math.floor(usable(tp) / COL));
      const edge = Math.random() < 0.45;
      const c = edge
        ? Math.random() < 0.5
          ? 1 + Math.floor(Math.random() * 3)
          : end - 1 - Math.floor(Math.random() * 3)
        : 2 + Math.floor(Math.random() * Math.max(1, end - 4));
      const hc = tp.h[c] ?? 0;
      if (hc < maxPile * 0.45) continue;
      const take = Math.min(hc * 0.5, 3);
      for (let d = -2; d <= 2; d++) {
        const k = c + d;
        if (k >= 0 && k < tp.h.length)
          tp.h[k] = Math.max(0.6, tp.h[k]! - take * (1 - Math.abs(d) / 3));
      }
      const x = tp.left + c * COL;
      const dir = edge ? (c < end / 2 ? -1 : 1) : Math.random() - 0.5;
      for (let i = 0; i < 3 + Math.floor(take); i++)
        puffs.push({
          ...newFlake(),
          x: x + (Math.random() - 0.5) * 8,
          y: tp.top - hc * Math.random(),
          r: 1.2 + Math.random() * 1.8,
          vx: dir * (0.4 + Math.random() * 0.8),
          vy: 0.2 + Math.random() * 0.6,
          a: 0.95,
        });
    }
  }

  function drawPiles() {
    ctx!.fillStyle = pal.pile;
    ctx!.strokeStyle = pal.pileEdge;
    ctx!.lineWidth = 1;
    for (const tp of tops) {
      if (!visibleTop(tp)) continue;
      const end = Math.floor(usable(tp) / COL);
      ctx!.beginPath();
      ctx!.moveTo(tp.left, tp.top + 1.5);
      let px = tp.left;
      let py = tp.top - (tp.h[0] ?? 0);
      ctx!.lineTo(px, py);
      for (let c = 1; c <= end && c < tp.h.length; c++) {
        const x = tp.left + c * COL;
        const y = tp.top - tp.h[c]!;
        ctx!.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
        px = x;
        py = y;
      }
      ctx!.lineTo(tp.left + end * COL, tp.top + 1.5);
      ctx!.closePath();
      ctx!.fill();
      ctx!.stroke();
    }
  }

  function drawResting(t: number) {
    for (const tp of tops) {
      if (!tp.rest.length) continue;
      // Kelopak/konfeti memudar setelah 14 detik.
      tp.rest = tp.rest.filter((r) => t - r.born < 14000);
      if (!visibleTop(tp)) continue;
      for (const r of tp.rest) {
        const age = (t - r.born) / 14000;
        const alpha = age > 0.8 ? (1 - age) * 5 : 1;
        const x = tp.left + r.x;
        const y = tp.top - r.r * 0.35;
        if (kind === "sakura") drawPetal(x, y, r.r, Math.PI / 2 + r.rot * 0.2, alpha * 0.9);
        else drawConfetti(x, y, r.r, r.rot * 0.15, r.c, alpha);
      }
    }
  }

  function drawEdgeGlow(color: string) {
    if (!ptr.active) return;
    for (const tp of tops) {
      if (!visibleTop(tp) && !(tp.top < H && tp.top + tp.height > occludeTop)) continue;
      const cx = Math.max(tp.left, Math.min(ptr.x, tp.left + tp.width));
      const cy = Math.max(tp.top, Math.min(ptr.y, tp.top + tp.height));
      const d = Math.hypot(ptr.x - cx, ptr.y - cy);
      if (d > 140) continue;
      const a = (1 - d / 140) * 0.9;
      const y = tp.top + 0.5;
      if (y < occludeTop || y > occludeBottom) continue;
      const g = ctx!.createLinearGradient(ptr.x - 140, 0, ptr.x + 140, 0);
      g.addColorStop(0, "transparent");
      g.addColorStop(0.5, color);
      g.addColorStop(1, "transparent");
      ctx!.save();
      ctx!.globalAlpha = a;
      ctx!.strokeStyle = g;
      ctx!.lineWidth = 2;
      ctx!.shadowColor = color;
      ctx!.shadowBlur = 10;
      ctx!.beginPath();
      ctx!.moveTo(tp.left, y);
      ctx!.lineTo(tp.left + usable(tp), y);
      ctx!.stroke();
      ctx!.restore();
    }
  }

  function stepSparks(dt: number) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]!;
      s.life += dt;
      s.vx *= 0.985;
      s.vy = s.vy * 0.985 + (s.trail ? 0.045 : 0.02) * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const a = 1 - s.life / s.max;
      if (a <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx!.globalAlpha = a;
      ctx!.fillStyle = s.c;
      ctx!.beginPath();
      ctx!.arc(s.x, s.y, s.trail ? 1.8 : 1.4, 0, Math.PI * 2);
      ctx!.fill();
      if (s.trail) {
        ctx!.globalAlpha = a * 0.35;
        ctx!.strokeStyle = s.c;
        ctx!.lineWidth = 1;
        ctx!.beginPath();
        ctx!.moveTo(s.x, s.y);
        ctx!.lineTo(s.x - s.vx * 4, s.y - s.vy * 4);
        ctx!.stroke();
      }
    }
    ctx!.globalAlpha = 1;
  }

  function stepRockets(dt: number, t: number) {
    if (t > nextFirework && rockets.length < 2) {
      const cs = confettiColors();
      rockets.push({
        x: W * (0.15 + Math.random() * 0.7),
        y: H + 10,
        ty: H * (0.15 + Math.random() * 0.3),
        vy: -(6 + Math.random() * 2.5),
        c: cs[Math.floor(Math.random() * cs.length)] ?? pal.volt,
      });
      nextFirework = t + 2600 + Math.random() * 2600;
    }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i]!;
      r.y += r.vy * dt;
      ctx!.globalAlpha = 0.9;
      ctx!.strokeStyle = r.c;
      ctx!.lineWidth = 1.5;
      ctx!.beginPath();
      ctx!.moveTo(r.x, r.y);
      ctx!.lineTo(r.x, r.y + 14);
      ctx!.stroke();
      if (r.y <= r.ty) {
        burst(r.x, r.y, coarse ? 34 : 52);
        rockets.splice(i, 1);
      }
    }
    ctx!.globalAlpha = 1;
  }

  function drawPointerFx(t: number) {
    if (!ptr.active) return;
    const color = kind === "ramadan" ? pal.gold : pal.volt;
    const g = ctx!.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, kind === "neon" ? 220 : 160);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    ctx!.globalAlpha = kind === "neon" ? 0.12 : 0.08;
    ctx!.fillStyle = g;
    ctx!.fillRect(ptr.x - 240, ptr.y - 240, 480, 480);
    ctx!.globalAlpha = 1;
    if (kind !== "neon") return;
    const pts = trail.filter((p) => t - p.t < 420);
    if (pts.length < 2) return;
    ctx!.save();
    ctx!.strokeStyle = color;
    ctx!.shadowColor = color;
    ctx!.shadowBlur = 12;
    ctx!.lineCap = "round";
    for (let i = 1; i < pts.length; i++) {
      ctx!.globalAlpha = (i / pts.length) * (1 - (t - pts[i]!.t) / 420);
      ctx!.lineWidth = 1 + (i / pts.length) * 2.5;
      ctx!.beginPath();
      ctx!.moveTo(pts[i - 1]!.x, pts[i - 1]!.y);
      ctx!.lineTo(pts[i]!.x, pts[i]!.y);
      ctx!.stroke();
    }
    ctx!.restore();
  }

  let lastTops = 0;
  function frame(now: number) {
    if (!running) return;
    const dt = Math.min(3, (now - last) / 16.67);
    last = now;
    if (now - lastTops > 120) {
      refreshTops();
      lastTops = now;
    } else {
      // Posisi berubah saat menggulir: perbarui koordinat tanpa query ulang.
      for (const tp of tops) {
        const r = tp.el.getBoundingClientRect();
        tp.left = r.left;
        tp.top = r.top;
      }
    }
    ctx!.clearRect(0, 0, W, H);

    if (kind === "christmas" || kind === "sakura" || kind === "newyear") {
      stepFalling(dt, now);
      brushTops(now);
    }
    if (kind === "christmas") {
      shedPiles(dt);
      drawPiles();
      ctx!.fillStyle = pal.snow;
      for (const f of flakes) {
        ctx!.globalAlpha = f.a;
        ctx!.beginPath();
        ctx!.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx!.fill();
      }
    }
    if (kind === "sakura") {
      drawResting(now);
      for (const f of flakes) drawPetal(f.x, f.y, f.r, f.rot, 0.8);
    }
    if (kind === "newyear") {
      drawResting(now);
      for (const f of flakes) drawConfetti(f.x, f.y, f.r, f.rot, f.c, 0.9);
      stepRockets(dt, now);
    }
    if (kind === "ramadan") {
      for (const s of stars) {
        const a = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(now * 0.001 * s.sp + s.ph));
        let x = s.x;
        let y = s.y;
        if (ptr.active) {
          const d = Math.hypot(x - ptr.x, y - ptr.y);
          if (d < 120) {
            const k = (1 - d / 120) * 6;
            x += ((x - ptr.x) / (d || 1)) * k;
            y += ((y - ptr.y) / (d || 1)) * k;
          }
        }
        ctx!.globalAlpha = a;
        ctx!.fillStyle = pal.gold;
        ctx!.beginPath();
        ctx!.arc(x, y, s.r, 0, Math.PI * 2);
        ctx!.fill();
      }
      ctx!.globalAlpha = 1;
      for (const l of lanterns) {
        l.y -= l.vy * dt;
        if (ptr.active) {
          const dx = l.x - ptr.x;
          if (Math.abs(dx) < 120 && Math.abs(l.y - ptr.y) < 120)
            l.x += Math.sign(dx || 1) * 0.6 * dt;
        }
        if (l.y < -40) Object.assign(l, { y: H + 40, x: Math.random() * W });
        drawLantern(l, now);
      }
      drawEdgeGlow(pal.gold);
    }
    if (kind === "neon") drawEdgeGlow(pal.volt);
    if (kind === "ramadan" || kind === "neon") drawPointerFx(now);

    // Butiran yang tersapu dari tumpukan.
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i]!;
      p.vy += 0.06 * dt;
      p.vx *= 0.97;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += 0.05 * dt;
      if (p.y > H + 10) {
        puffs.splice(i, 1);
        continue;
      }
      if (kind === "christmas") {
        ctx!.globalAlpha = p.a;
        ctx!.fillStyle = pal.snow;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.r * 0.8, 0, Math.PI * 2);
        ctx!.fill();
      } else if (kind === "sakura") drawPetal(p.x, p.y, p.r, p.rot, 0.8);
      else drawConfetti(p.x, p.y, p.r, p.rot, p.c, 0.9);
    }
    if (puffs.length > 160) puffs.splice(0, puffs.length - 160);
    ctx!.globalAlpha = 1;
    stepSparks(dt);
    raf = requestAnimationFrame(frame);
  }

  function onVisibility() {
    if (document.hidden) {
      running = false;
      cancelAnimationFrame(raf);
    } else if (!running) {
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  const themeObserver = new MutationObserver(() => {
    pal = readPalette();
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "class"],
  });

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });
  window.addEventListener("pointerup", onUp, { passive: true });
  document.addEventListener("pointerleave", onLeave);
  window.addEventListener("blur", onLeave);
  document.addEventListener("visibilitychange", onVisibility);
  raf = requestAnimationFrame(frame);

  return () => {
    running = false;
    cancelAnimationFrame(raf);
    themeObserver.disconnect();
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointerup", onUp);
    document.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("blur", onLeave);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
