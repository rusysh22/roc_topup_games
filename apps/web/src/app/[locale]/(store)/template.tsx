import type { ReactNode } from "react";

/**
 * G2 — transisi halaman: template di-mount ulang setiap navigasi, jadi konten baru
 * masuk dengan opacity 0→1 + translateY 8px→0 (220ms). Reduced motion: instan.
 */
export default function StoreTemplate({ children }: { children: ReactNode }) {
  return <div className="animate-[page-in_var(--dur-base)_var(--ease-out)]">{children}</div>;
}
