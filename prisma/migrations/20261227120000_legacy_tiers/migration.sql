-- D-049: tier harga mengikuti sistem lama MapleCGG (member / silver / gold / pro).
-- RESELLER berganti nama menjadi PRO (pengguna & harga yang ada ikut otomatis).
-- Nilai enum baru tidak boleh dipakai di transaksi yang sama → pengisian harga di migrasi berikutnya.
ALTER TYPE "PriceTier" RENAME VALUE 'RESELLER' TO 'PRO';
ALTER TYPE "PriceTier" ADD VALUE 'SILVER' BEFORE 'PRO';
ALTER TYPE "PriceTier" ADD VALUE 'GOLD' BEFORE 'PRO';
