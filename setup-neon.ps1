# Creates RupeeRisk tables + admin user on Neon (does not change local apps/web/.env).
param(
  [string]$DatabaseUrl = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$web = Join-Path $root "apps\web"

if (-not $DatabaseUrl) {
  $DatabaseUrl = $env:NEON_DATABASE_URL
}

if (-not $DatabaseUrl) {
  Write-Host ""
  Write-Host 'Neon is connected from Vercel, but it is EMPTY - no User table yet.'
  Write-Host 'This script creates tables and the admin login on Neon.'
  Write-Host ""
  Write-Host '1. Open https://console.neon.tech'
  Write-Host '2. Your project -> Dashboard -> Connection string'
  Write-Host '3. Copy the URI with the actual password, not stars'
  Write-Host '4. Paste below and press Enter'
  Write-Host ""
  $DatabaseUrl = Read-Host 'Neon DATABASE_URL'
}

$DatabaseUrl = $DatabaseUrl.Trim().Trim("'").Trim([char]34)
if ($DatabaseUrl -notmatch '^postgres(ql)?://') {
  throw 'That does not look like a postgresql:// URL.'
}

# Migrations need the DIRECT host (no -pooler). Queries on Vercel can keep the pooler URL.
$direct = $DatabaseUrl -replace '-pooler', ''
if ($direct -notmatch 'sslmode=') {
  if ($direct.Contains('?')) {
    $direct = '{0}&sslmode=require' -f $direct
  } else {
    $direct = '{0}?sslmode=require' -f $direct
  }
}

Write-Host ""
Write-Host 'Using Neon DIRECT host for migrate + seed (pooler stripped if present).'
Write-Host 'Local Windows Postgres is left untouched.'
Write-Host ""

$env:DATABASE_URL = $direct
$env:NODE_ENV = "development"

Set-Location $web

Write-Host '==> prisma migrate deploy'
npx prisma migrate deploy
if ($LASTEXITCODE -ne 0) {
  Write-Host 'migrate deploy failed - trying prisma db push (empty Neon is OK)'
  npx prisma db push
  if ($LASTEXITCODE -ne 0) { throw 'Could not create tables on Neon.' }
}

Write-Host '==> seed admin'
npx tsx prisma/seed.ts
if ($LASTEXITCODE -ne 0) { throw 'Seed failed.' }

Write-Host ""
Write-Host 'Done. Refresh your Vercel /api/ops/health URL'
Write-Host '  expect ok: true and users >= 1'
Write-Host 'Login: admin  /  LeadCapAdmin!99'
Write-Host ""
Write-Host 'On Vercel, keep the pooled URL. If the host contains -pooler, add pgbouncer=true'
Write-Host ""
