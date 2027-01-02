import { describe, expect, it } from "vitest";

import { cmsSkeletonKind } from "../../apps/web/src/components/cms/skeleton-kind";

describe("cmsSkeletonKind (D-074)", () => {
  it("memilih pola sesuai alamat tujuan", () => {
    expect(cmsSkeletonKind("/cms/dashboard")).toBe("report");
    expect(cmsSkeletonKind("/cms/reports/profit")).toBe("report");
    expect(cmsSkeletonKind("/cms/orders")).toBe("list");
    expect(cmsSkeletonKind("/cms/catalog/games")).toBe("list");
    expect(cmsSkeletonKind("/cms/catalog/games/abc123")).toBe("form");
    expect(cmsSkeletonKind("/cms/catalog/skus/new")).toBe("form");
    expect(cmsSkeletonKind("/cms/settings/store")).toBe("form");
  });
});
