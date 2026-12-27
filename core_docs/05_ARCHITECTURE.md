# 05 — Arsitektur Teknis

## 1. Stack (versi diverifikasi ulang di Batch 00 dari dokumentasi resmi)

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript strict | Sama dengan roc_tax; SSR/ISR untuk SEO halaman game |
| UI | Tailwind CSS v4 + komponen milik sendiri (gaya shadcn) + `lucide-react` | Kontrol penuh atas desain anti-slop |
| Font | `@fontsource-variable/lexend`, `@fontsource/jetbrains-mono` | Self-host, tanpa request eksternal |
| Animasi | CSS + `motion` (lazy, terbatas) | Lihat `08_ANIMATION_SPEC.md` |
| Validasi | Zod di setiap boundary | |
| DB | PostgreSQL 17 + Prisma | Transaksi & row lock untuk saldo/kuota |
| Auth | Better Auth (email+password, email OTP, Google; 2FA TOTP) | Sama dengan roc_tax |
| Job queue | `pg-boss` (berbasis Postgres) | Tanpa Redis di MVP; retry, backoff, cron rekonsiliasi |
| Realtime status | Server-Sent Events + fallback polling | Ringan, cukup satu arah |
| Storage gambar | S3-compatible (R2/MinIO lokal) + `next/image` | Banner, cover, bukti |
| Email | SMTP adapter (Mailpit lokal) | |
| WhatsApp | Adapter penyedia WA API (open item) | |
| Captcha | Cloudflare Turnstile | Tak terlihat untuk pengguna normal |
| Test | Vitest (unit/integration), Playwright (E2E, visual) | |
| Deploy | Docker, standalone Next build, reverse proxy HTTPS | |

Monolit modular: satu app `apps/web` + worker `apps/worker` (memakai paket domain yang sama) — worker memproses fulfillment, notifikasi, rekonsiliasi.

## 2. Struktur folder kode

```
roc_topup_games/
├─ apps/
│  ├─ web/
│  │  └─ src/
│  │     ├─ app/
│  │     │  ├─ [locale]/(store)/…        storefront: beranda, topup/[slug], order/[invoice], account
│  │     │  ├─ [locale]/cms/…            back office
│  │     │  └─ api/
│  │     │     ├─ orders/                POST buat order, GET status, SSE stream
│  │     │     ├─ account-check/         cek ID game (proxy ke supplier, rate limited)
│  │     │     ├─ webhooks/payment/[gw]/ webhook gateway
│  │     │     ├─ webhooks/supplier/[sp]/callback supplier
│  │     │     └─ cms/…                  API CMS (izin per route)
│  │     ├─ components/
│  │     │  ├─ store/                    GameCard, ItemCard, OrderSummary, …
│  │     │  ├─ cms/                      layar per modul
│  │     │  ├─ views/                    ListPage, FormPage, Wizard, Kanban (pola roc_tax)
│  │     │  ├─ layout/                   store-shell, cms-shell, modules.ts
│  │     │  └─ ui/                       Button, Field, Combobox, Dialog, CodeBadge, RollingNumber
│  │     ├─ i18n/                        messages id/en, fields.ts, codes.ts, format.ts
│  │     ├─ styles/                      globals.css (token), motion.css
│  │     └─ server/
│  │        ├─ catalog/                  game, sku, harga per tier
│  │        ├─ orders/                   state machine, pembuatan order, price lock
│  │        ├─ payments/                 adapter gateway + implementasi
│  │        ├─ fulfillment/              adapter supplier + implementasi, retry, fallback
│  │        ├─ wallet/                   saldo & poin (ledger)
│  │        ├─ promos/
│  │        ├─ notifications/            WA & email adapter, template
│  │        ├─ fraud/                    rate limit, blacklist, aturan hold
│  │        ├─ auth/ · audit/ · policy.ts
│  │        └─ jobs/                     definisi job pg-boss
│  └─ worker/                            entry pg-boss worker
├─ prisma/                               schema.prisma, migrations, seed-dev.ts
├─ tests/ unit · integration · e2e
├─ core_docs/ progress/ design/          dokumen vibe coding
└─ compose.yaml                          postgres, minio, mailpit
```

## 3. Model data inti (ringkas)

```
User(id, email, phone, name, tier[PUBLIC|MEMBER|SILVER|GOLD|PRO], locale, twoFactor, createdAt)
CmsUser → User + CmsRole(OWNER|OPS|CS|FINANCE|CONTENT)

Game(id, slug, nameId, nameEn, publisher, coverUrl, iconUrl, categoryId, deliveryType, accountSchemaId,
     supportsIdCheck, termsId, termsEn, howToId, howToEn, status, sortOrder)
Category(id, slug, nameId, nameEn, sortOrder)
AccountSchema(id, fields JSON[{key,labelId,labelEn,type,regex,options,helpImageUrl}])
SkuGroup(id, gameId, nameId, nameEn, sortOrder)          -- "Diamond", "Weekly Pass"
Sku(id, gameId, groupId, nameId, nameEn, iconUrl, baseQty, bonusQty, deliveryType, allowQty,
    bestSeller, active, pricingMode[MANUAL|MARKUP], markupBp, markupFlat, roundTo)
SkuPrice(skuId, tier, price bigint)                       -- harga jual per tier
SkuSupplier(skuId, supplierId, supplierCode, costPrice bigint, priority, active, syncedAt)
Supplier(id, code, adapter, secretRef, balance bigint, lowBalanceThreshold, active)

PaymentMethod(id, code, group, gateway, nameId, nameEn, logoUrl, feeFlat bigint, feeBp int,
              feePaidBy[BUYER|STORE], minAmount, maxAmount, expiryMinutes, active, sortOrder)

Order(id, invoice unique, publicToken hash, userId?, phone, email?, locale, status, subtotal, fee,
      promoDiscount, pointsUsed, total, pointsEarned, promoCodeId?, idempotencyKey unique,
      ip, expiresAt, paidAt, completedAt, createdAt)
OrderLine(id, orderId, skuId, qty, unitPrice bigint, costPrice bigint, accountData JSON, nickname?)
Payment(id, orderId, methodId, gateway, gatewayRef unique, amount, status, payload JSON(redacted),
        expiresAt, paidAt)
Fulfillment(id, orderLineId, supplierId?, supplierRef, status, attempt, lastError, serial?, startedAt, finishedAt)
ManualTask(id, orderLineId, status, assigneeId, slaDueAt, notes)
OrderEvent(id, orderId, type, fromStatus, toStatus, actor, data JSON, createdAt)    -- append-only

WalletAccount(userId, balance bigint, version)            -- diubah HANYA via WalletEntry
WalletEntry(id, userId, type[TOPUP|PURCHASE|REFUND|ADJUST], amount bigint (+/-), balanceAfter, refType, refId, createdAt)  -- append-only, unik (refType, refId, type)
PointEntry(id, userId, type[EARN|REDEEM|EXPIRE|ADJUST], points, expiresAt, refId)

PromoCode(id, code unique, type[PERCENT|FLAT], value, maxDiscount, minSubtotal, quotaTotal, quotaPerUser,
          startsAt, endsAt, scope JSON, newUserOnly, active)
PromoRedemption(promoId, orderId unique, userKey, status[RESERVED|USED|RELEASED])
FlashSale(id, skuId, price, quota, sold, startsAt, endsAt)

WebhookEvent(id, source, eventId, unique(source,eventId), payloadHash, receivedAt, processedAt, result)
Review(id, orderId unique, userKey, gameId, rating, text, hidden, reply)
Banner, Page, Faq, NotificationTemplate, Setting(key, value JSON), Blacklist(type, value)
AuditLog(id, actorId, action, entity, entityId, before JSON, after JSON, reason, ip, createdAt)  -- append-only
```

Semua uang `BigInt` (Rupiah). Persen dalam basis poin. Trigger DB menolak UPDATE/DELETE pada tabel append-only.

## 4. State machine order

Satu fungsi `transitionOrder(tx, orderId, to, actor, data)` yang:
1. `SELECT … FOR UPDATE` order.
2. Cek transisi diizinkan dari tabel `ALLOWED[from]`.
3. Update status + tulis `OrderEvent` di transaksi yang sama.
4. Enqueue side effect (notifikasi, fulfillment) **setelah commit** (outbox pattern: tabel `OutboxJob` ditulis dalam transaksi, dipindahkan ke pg-boss oleh worker).

## 5. Keamanan

- Webhook: verifikasi signature dari raw body (`timingSafeEqual`), cek IP allowlist bila disediakan gateway, idempotensi `WebhookEvent`, cocokkan nominal & referensi.
- Cek ID game: endpoint publik rate-limited (per IP 20/menit), hasil di-cache 10 menit per (game, id), tidak membocorkan respons mentah supplier.
- Token halaman order disimpan sebagai hash.
- CMS: 2FA wajib, sesi 12 jam, izin di server, audit.
- Secrets hanya di env server; tabel menyimpan `secretRef` (nama env), bukan nilainya.
- CSP ketat; gambar dari domain storage yang diizinkan.

## 6. Environment variables (awal)

```
DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL, APP_URL
STORAGE_ENDPOINT, STORAGE_BUCKET, STORAGE_KEY, STORAGE_SECRET
SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM
TURNSTILE_SITE_KEY, TURNSTILE_SECRET
PAYMENT_<GW>_*      # diisi setelah gateway dipilih (open item)
SUPPLIER_<SP>_*     # diisi setelah supplier dipilih (open item)
WA_PROVIDER_*       # open item
```
