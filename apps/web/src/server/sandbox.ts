import "server-only";

/**
 * SEMENTARA (uji alur order tanpa gateway & supplier asli). `SANDBOX_MODE=1` mengizinkan adapter
 * SANDBOX_FAKE di production: tidak ada uang diterima & tidak ada barang dikirim.
 */
export function sandboxMode(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.SANDBOX_MODE === "1";
}
