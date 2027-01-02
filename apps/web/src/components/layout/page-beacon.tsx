"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** Kirim satu kunjungan per halaman toko: tanpa cookie, menghormati "jangan lacak" (D-077). */
export function PageBeacon() {
  const pathname = usePathname();
  const last = useRef("");

  useEffect(() => {
    if (last.current === pathname || navigator.doNotTrack === "1") return;
    const first = last.current === "";
    last.current = pathname;
    const body = JSON.stringify({
      path: pathname,
      // Perujuk & kampanye hanya berarti pada halaman pertama kunjungan.
      referrer: first ? document.referrer : "",
      utm: first ? (new URLSearchParams(window.location.search).get("utm_source") ?? "") : "",
    });
    navigator.sendBeacon?.("/api/collect", new Blob([body], { type: "application/json" }));
  }, [pathname]);

  return null;
}
