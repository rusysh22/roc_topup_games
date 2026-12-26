import { describe, expect, it } from "vitest";

import { normalizePhoneIntl } from "../../apps/web/src/lib/checkout/account";
import { groupPhone, smartPhoneInput } from "../../apps/web/src/lib/phone-input";

describe("smartPhoneInput", () => {
  it.each([
    ["081234567890", "62", "812-3456-7890"],
    ["81234567890", "62", "812-3456-7890"],
    ["0812 3456 7890", "62", "812-3456-7890"],
    ["+62 812-3456-7890", "62", "812-3456-7890"],
    ["62812-3456-7890", "62", "812-3456-7890"],
    ["(0812) 3456.7890", "62", "812-3456-7890"],
  ])("%s → %s", (raw, cc, local) => {
    const r = smartPhoneInput(raw, cc);
    expect(r).toEqual({ countryCode: "62", local });
    expect(normalizePhoneIntl(r.countryCode, r.local)).toBe("6281234567890");
  });

  it("detects another country from a pasted + prefix", () => {
    expect(smartPhoneInput("+60 12-345 6789", "62")).toEqual({
      countryCode: "60",
      local: "123-4567-89",
    });
    expect(smartPhoneInput("0065 9123 4567", "62").countryCode).toBe("65");
  });

  it("keeps partial typing stable", () => {
    expect(smartPhoneInput("6", "62").local).toBe("6");
    expect(smartPhoneInput("08", "62").local).toBe("8");
    expect(smartPhoneInput("0", "62").local).toBe("");
    expect(smartPhoneInput("", "62").local).toBe("");
  });

  it("groups digits", () => {
    expect(groupPhone("0812345", "62")).toBe("0812-345");
    expect(groupPhone("812345678", "62")).toBe("812-3456-78");
  });
});
