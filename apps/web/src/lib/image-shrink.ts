"use client";

const MAX_SIDE = 1600;
const MAX_BYTES = 2 * 1024 * 1024;

/**
 * Perkecil foto di peramban sebelum diunggah: foto kamera HP bisa 5 MB lebih, server menerima
 * maksimal 2 MB. `null` = bukan gambar yang bisa dibaca atau tetap terlalu besar.
 */
export async function shrinkImage(file: File): Promise<File | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return file.size <= MAX_BYTES ? file : null;
    // Latar putih: PNG transparan menjadi hitam bila langsung disimpan sebagai JPEG.
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
    if (!blob || blob.size > MAX_BYTES) return null;
    return new File([blob], "bukti.jpg", { type: "image/jpeg" });
  } catch {
    return null;
  }
}
