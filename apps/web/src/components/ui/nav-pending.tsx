"use client";

import { useLinkStatus } from "next/link";

/**
 * Taruh di dalam `<Link>` filter/halaman tabel. Selama data baru dimuat, area `data-nav-dim` di
 * halaman yang sama diredupkan (globals.css), tabel lama tetap terlihat (D-074).
 */
export function NavPending() {
  const { pending } = useLinkStatus();
  return pending ? <span hidden data-nav-pending="" /> : null;
}
