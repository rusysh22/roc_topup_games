/** Masker nama reviewer (REV-02): `"Raka Pratama"` → `"Ra***a"`, tamu → `"Buyer ••••90"`. */
export function maskReviewerName(name: string, phone: string): string {
  const first = name.trim().split(/\s+/)[0] ?? "";
  if (first.length >= 3) {
    return `${first.slice(0, 2)}***${first.slice(-1)}`;
  }
  if (first.length === 2) {
    return `${first[0]}***`;
  }
  const digits = phone.replace(/\D/g, "");
  if (digits.length >= 2) {
    return `Buyer ••••${digits.slice(-2)}`;
  }
  return "Buyer ***";
}
