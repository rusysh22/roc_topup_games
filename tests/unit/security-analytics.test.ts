import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  deviceOf,
  isBot,
  normalizePagePath,
  sourceOf,
} from "../../apps/web/src/lib/analytics/page-view";
import { scanRequest } from "../../apps/web/src/lib/security/request-scan";
import { clientIp } from "../../apps/web/src/server/client-ip";

describe("scanRequest (D-077)", () => {
  it.each([
    ["/.env", ""],
    ["/id/.git/config", ""],
    ["/wp-login.php", ""],
    ["/api-docs/../phpmyadmin/", ""],
    ["/backup.sql", ""],
  ])("menandai pemindai: %s", (path, search) => {
    expect(scanRequest(path, search)).toBe("PROBE");
  });

  it.each([
    ["/id/search", "?q=%3Cscript%3Ealert(1)%3C/script%3E"],
    ["/id/search", "?q=%253Cscript%253E"],
    ["/id/search", "?q=1'+OR+'1'='1"],
    ["/id/topup/x", "?id=1+UNION+SELECT+password"],
    ["/id/..%2f..%2f..%2fetc/passwd", ""],
  ])("menandai injeksi: %s%s", (path, search) => {
    expect(scanRequest(path, search)).toBe("INJECTION");
  });

  it.each([
    ["/", ""],
    ["/id/topup/mobile-legends", "?ref=ig"],
    ["/id/search", "?q=pass+mingguan+%26+diamond"],
    ["/id/search", "?q=union+selection"],
    ["/id/search", "?q=50%25+off"],
    ["/en/order/RD-123", "?t=abc.def-ghi"],
    ["/.well-known/security.txt", ""],
  ])("meloloskan pembeli biasa: %s%s", (path, search) => {
    expect(scanRequest(path, search)).toBeNull();
  });
});

describe("analitik kunjungan (D-077)", () => {
  it("membuang bahasa, query, dan nomor invoice", () => {
    expect(normalizePagePath("/id")).toEqual({ path: "/", kind: "HOME" });
    expect(normalizePagePath("/en/topup/Free-Fire/?utm_source=ig")).toEqual({
      path: "/topup/free-fire",
      kind: "PRODUCT",
    });
    expect(normalizePagePath("/id/order/RD-9X?t=rahasia")).toEqual({
      path: "/order",
      kind: "ORDER",
    });
  });

  it("mengabaikan CMS dan alamat yang bukan halaman toko", () => {
    expect(normalizePagePath("/id/cms/orders")).toBeNull();
    expect(normalizePagePath("/api/orders")).toBeNull();
    expect(normalizePagePath("/id/<script>")).toBeNull();
  });

  it("mengenali robot, perangkat, dan asal", () => {
    const iphone =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBot("")).toBe(true);
    expect(isBot(iphone)).toBe(false);
    expect(deviceOf(iphone)).toBe("MOBILE");
    expect(deviceOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("DESKTOP");
    expect(sourceOf("", "https://l.instagram.com/?u=x", "toko.test")).toBe("instagram.com");
    expect(sourceOf("IG_Story", "https://google.com", "toko.test")).toBe("ig_story");
    expect(sourceOf("", "https://www.toko.test/id", "toko.test:3000")).toBe("");
  });
});

describe("clientIp", () => {
  const old = process.env.TRUSTED_PROXY_HOPS;
  afterEach(() => {
    if (old === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = old;
  });
  const ip = (xff: string) => clientIp(new Headers({ "x-forwarded-for": xff }));

  it("dengan TRUSTED_PROXY_HOPS, alamat palsu kiriman pengunjung diabaikan", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    expect(ip("1.1.1.1, 203.0.113.9")).toBe("203.0.113.9");
    process.env.TRUSTED_PROXY_HOPS = "2";
    expect(ip("1.1.1.1, 203.0.113.9, 10.0.0.1")).toBe("203.0.113.9");
  });

  it("tanpa pengaturan memakai alamat pertama; tanpa header → unknown", () => {
    delete process.env.TRUSTED_PROXY_HOPS;
    expect(ip("::ffff:203.0.113.9")).toBe("203.0.113.9");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
