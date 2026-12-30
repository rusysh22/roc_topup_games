"use client";

/**
 * Error boundary tingkat root — menangkap kegagalan di root layout itu sendiri.
 * Harus mendefinisikan <html> <body> sendiri (Next App Router). Teks ditulis
 * bilingual inline karena root layout bisa gagal sebelum locale diketahui.
 */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="id">
      <body className="bg-void text-bone">
        <main className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col justify-center px-5">
          <h1 className="text-[22px] leading-[30px] font-bold">Terjadi kesalahan</h1>
          <p className="mt-2 text-[15px] leading-6 text-fog">
            Something went wrong. Coba muat ulang halaman ini.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 min-h-[44px] w-fit rounded-sm bg-volt px-5 text-[15px] font-semibold text-volt-ink"
          >
            Coba lagi / Try again
          </button>
        </main>
      </body>
    </html>
  );
}
