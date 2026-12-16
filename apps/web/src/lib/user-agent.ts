/**
 * Label perangkat sederhana dari User-Agent untuk daftar sesi (ACC-07). Bukan sidik jari:
 * hanya "Browser · OS". Tidak dikenali → null (UI menulis "Perangkat tidak dikenal").
 */
export type DeviceInfo = { label: string | null; mobile: boolean };

export function describeUserAgent(ua: string | null | undefined): DeviceInfo {
  if (!ua) return { label: null, mobile: false };
  const mobile = /Mobile|Android|iPhone|iPad/i.test(ua);
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : null;
  const os = /Windows/.test(ua)
    ? "Windows"
    : /iPhone|iPad|iOS/.test(ua)
      ? "iOS"
      : /Android/.test(ua)
        ? "Android"
        : /Mac OS X|Macintosh/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : null;
  const parts = [browser, os].filter(Boolean);
  return { label: parts.length ? parts.join(" · ") : null, mobile };
}
