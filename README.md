# SnapStudio Sosmed

SnapTik-inspired multi-platform **URL Hub & Short-Video Generator** built for **TikTok, Instagram, Facebook, YouTube, RedNote (小红书), and Shopee**.

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/viralaffliatte-jpg/snapstudio-sosmed)

## What REA Found on `snaptik.app`

Using `rea list-browser-targets`, `rea inspect-web-page`, and `rea analyze-web-bundle` against `https://snaptik.app/` (redirected to `/en3`):

- **UX Pattern**: Single-focus hero with URL input, clipboard `Paste` button, primary CTA, 6-card feature grid, 3-step guide, and FAQ accordion.
- **Client Bundle** (6 scripts, 5,978 AST nodes parsed): `js/core.min.js` (24 KB), `js/ui.min.js` (1.1 KB), and `js/ads.min.js` (3.6 KB) fetch a short-lived token from `/api/token` before calling backend extraction endpoints via dynamic `fetch()`.
- **SnapStudio Architecture**: Reproduces that lightweight tokenized `/api/token` → `/api/resolve` pattern on Netlify Functions while adding a built-in client-side **Video & Slideshow Studio** so creators can produce safe-zone-ready videos for all 6 platforms immediately.

## Features

- **URL Hub**: Auto-detects TikTok, Instagram, Facebook, YouTube, RedNote, and Shopee links, fetches official oEmbed & OpenGraph metadata, and supports any pluggable **Cobalt-compatible / custom `yt-dlp` Extractor API**.
- **Video Studio**: HTML5 Canvas + Web Audio + `MediaRecorder` exporter creating real MP4/WebM videos in `9:16`, `3:4` (RedNote), `1:1`, and `16:9` with live safe-zone preview overlays, Ken Burns image backgrounds, animated kinetic copy, transitions, and Pulse Beat or uploaded audio.
- **Multi-Platform Caption Kit**: One-click tailored captions and hashtags for all 6 platforms.
- **Supabase Cloud Library**: Syncs resolved links and saved video projects to Postgres (`resolved_links` and `video_projects`) with workspace-scoped RLS policies (`x-workspace-id`).

## Stack

- **Frontend**: Vite 6, React 19, TypeScript, Vanilla CSS
- **Serverless API**: Netlify Functions (`netlify/functions/token.mts`, `netlify/functions/resolve.mts`)
- **Database**: Supabase Postgres with Row Level Security (`supabase/migrations/20261226000001_init_snapstudio.sql`)
- **Hosting**: Netlify (`netlify.toml`)

## Local Setup

```bash
npm install
cp .env.example .env
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev
```

For full serverless testing of `/api/token` and `/api/resolve` locally, use `netlify dev`.

## Environment Variables

| Variable | Scope | Description |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Builds / Client | Supabase project URL (`https://<ref>.supabase.co`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Builds / Client | Supabase publishable key (`sb_publishable_...`) |
| `SNAPSTUDIO_TOKEN_SECRET` | Functions (secret) | HMAC-SHA256 signing secret for `/api/token` |
| `EXTRACTOR_API_URL` | Functions (optional) | Cobalt-compatible or custom JSON extractor endpoint |
| `EXTRACTOR_API_KEY` | Functions (optional) | API key sent to `EXTRACTOR_API_URL` |

## Membership, Credits & Partner Programme (AVG Bot-Inspired)

Modeled on REA findings from `https://avgbot.io/`:

- **Pay-per-generation credits**: `1 credit = RM0.10` with **no monthly subscription** and automatic credit refund on export failure.
- **Credit Packs (MYR)**: RM10 (`100 cr`), RM30 (`+30 bonus`), RM50 (`+75 bonus`, **Most Popular**), RM100 (`+200 bonus`), RM1,000 (`+300 bonus`).
- **Annual VIP Pass**: Regular `RM99.00/year`, **50% off launch offer (`RM49.50`) for the first 120 members** tracked live in `public.vip_launch_config`. Lowers video export credit cost (standard is 20% higher) and boosts partner commission from **20% → 25%**.
- **Partner / Affiliate Programme**: Unique referral links (`/?ref=CODE`) earn 20% (standard) or 25% (VIP) commission on every referral top-up.
- **Bilingual EN / BM Toggle**: Switch English and Bahasa Melayu across the app header, hero, Video Studio, and Membership views.
- **Pluggable Malaysian Payment Gateways**: `/api/checkout` and `/api/payment-webhook` support **ToyyibPay**, **Billplz**, **Stripe MY (Cards/FPX)**, and instant **Sandbox Test** mode.

> **Before accepting live payments**: disable or restrict `public.sandbox_complete_order` and connect verified webhook settlement using `SUPABASE_SERVICE_ROLE_KEY` in Netlify Functions env vars.
