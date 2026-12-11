# Jalankan Claude Code memakai DeepSeek lewat Aria Router (router.ariaseta.com).
# Pengaturan hanya berlaku di proses ini; sesi Claude Code lain tidak terpengaruh.
#
# MODEL DIKUNCI:
#   utama : deepseek-v4.1-flash-1017   (versi flash terbaru, termasuk paket token)
#   kecil : deepseek-v4.1-flash:fast   (model yang sama via jalur cepat, termasuk paket)
# Kunci + hook ada di .claude/deepseek-settings.json (availableModels). Model lain, termasuk
# deepseek-v4-pro yang memakai saldo, ditolak walau dipilih lewat /model atau --model.
#
# Pakai (dari folder proyek):
#   .\scripts\claude-deepseek.ps1                    # sesi interaktif
#   .\scripts\claude-deepseek.ps1 "/start-batch 00"  # langsung mulai batch
#   .\scripts\claude-deepseek.ps1 -p "pertanyaan"     # mode sekali jawab

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$keyFile = Join-Path $root "key-deepsek"
$lockFile = Join-Path $root ".claude\deepseek-settings.json"
if (-not (Test-Path $keyFile)) { throw "File kunci tidak ditemukan: $keyFile" }
if (-not (Test-Path $lockFile)) { throw "File kunci model tidak ditemukan: $lockFile" }
$key = (Get-Content $keyFile -Raw).Trim()
if (-not $key.StartsWith("sk-")) { throw "Isi key-deepsek tidak terlihat seperti API key Aria Router (harus diawali sk-)." }

$main  = "deepseek-v4.1-flash-1017"
$small = "deepseek-v4.1-flash:fast"

# Claude Code menambahkan /v1/messages sendiri, jadi base URL TANPA /v1.
$env:ANTHROPIC_BASE_URL   = "https://router.ariaseta.com"
$env:ANTHROPIC_AUTH_TOKEN = $key          # dikirim sebagai Authorization: Bearer
Remove-Item Env:ANTHROPIC_API_KEY -ErrorAction SilentlyContinue
# Semua alias (opus/sonnet/haiku) diarahkan ke DeepSeek, jadi /model opus pun tetap DeepSeek.
$env:ANTHROPIC_MODEL                = $main
$env:ANTHROPIC_DEFAULT_OPUS_MODEL   = $main
$env:ANTHROPIC_DEFAULT_SONNET_MODEL = $main
$env:ANTHROPIC_DEFAULT_HAIKU_MODEL  = $small
$env:ANTHROPIC_SMALL_FAST_MODEL     = $small
$env:CLAUDE_CODE_SUBAGENT_MODEL     = $main
$env:CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1"

# Konteks: router memberi 1M token, tapi model flash makin tidak presisi bila konteks panjang.
# Auto-compact dipicu di ~160k token (min 100k). Setelah compact, hook context-anchor
# menyuntikkan ulang aturan inti + status + progress/CURRENT_TASK.md dari file.
# Ubah sementara: $env:DS_COMPACT_AT = "120000" sebelum menjalankan skrip.
$env:CLAUDE_CODE_AUTO_COMPACT_WINDOW = if ($env:DS_COMPACT_AT) { $env:DS_COMPACT_AT } else { "160000" }

Write-Host "Claude Code -> Aria Router | dikunci: $main (kecil: $small)" -ForegroundColor Green
Set-Location $root
& claude --settings $lockFile @args
exit $LASTEXITCODE
