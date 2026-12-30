import { describe, expect, it } from "vitest";

import { isBlackLogo } from "../../apps/web/src/lib/logo-tone";

const px = (...colors: [number, number, number, number][]) => colors.flat();

describe("isBlackLogo", () => {
  it("logo hitam, juga bila sebagian berwarna", () => {
    expect(isBlackLogo(px([0, 0, 0, 255]))).toBe(true);
    expect(isBlackLogo(px([0, 0, 0, 255], [17, 17, 17, 255], [0, 174, 214, 255]))).toBe(true);
  });
  it("logo cerah dan warna tua = warna asli", () => {
    expect(isBlackLogo(px([17, 142, 234, 255]))).toBe(false);
    expect(isBlackLogo(px([0, 61, 121, 255]))).toBe(false);
    expect(isBlackLogo(px([76, 42, 134, 255]))).toBe(false);
  });
  it("piksel transparan diabaikan", () => {
    expect(isBlackLogo(px([0, 0, 0, 0], [0, 0, 0, 0], [255, 255, 255, 255]))).toBe(false);
    expect(isBlackLogo(px([0, 0, 0, 0]))).toBe(false);
  });
});
