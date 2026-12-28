/** Nomor WhatsApp dari CMS (62…/08…) → tautan wa.me; kosong bila tidak valid. */
export function waLink(raw: string, message = ""): string {
  const digits = raw.replace(/\D/g, "").replace(/^0/, "62");
  if (digits.length < 9) return "";
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}
