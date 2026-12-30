/**
 * Apakah kalimat promo memuat nominal atau persen (Rp10.000, 5rb, 10%)? Nilai promo sudah tampil
 * di gambar kartu, jadi kalimat seperti itu tidak diulang di bawahnya (D-065).
 */
export function mentionsPromoValue(text: string): boolean {
  return /(?:Rp|IDR)\s?\d|\d\s?(?:%|(?:persen|percent|rb|ribu|jt|juta|k)\b)/i.test(text);
}
