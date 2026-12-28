# Revora Esports — Web Application

Production web frontend for **Revora Esports**, sharing the live Supabase backend and economy (`1 AC = ₹1 INR`) with the Revora Android app.

## Stack

- React 18 + TypeScript + Vite
- Tailwind CSS (dark charcoal `#0A0E14` / `#111722` palette, `#0095F6` brand accent from Revora Android `Theme.kt`)
- `@supabase/supabase-js` (anon/publishable client only)
- Lucide React icons

## Setup

1. Copy `.env.example` to `.env.local` and fill in your values:

```env
VITE_SUPABASE_URL=https://soqgylafkwrrvlvuwbhw.supabase.co
VITE_SUPABASE_ANON_KEY=PASTE_YOUR_SUPABASE_ANON_KEY
VITE_APK_DOWNLOAD_URL=PASTE_YOUR_APK_LINK_OR_LEAVE_BLANK
VITE_ADS_ENABLED=false
```

2. Install and run locally:

```bash
npm install
npm run dev
```

3. Build for production:

```bash
npm run typecheck
npm run build
```

## Deployment (Cloudflare Workers Static Assets / Pages)

- Build command: `npm run build`
- Build output directory: `dist`
- SPA fallback is configured in `public/_redirects` (`/* /index.html 200`).
- Security headers (CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy) are configured in `public/_headers`.
- Default Android app download points to GitHub Release `v1.2.7` (`VITE_APK_DOWNLOAD_URL` overrides it).
- Live domain: `https://revoraesports.site` (Cloudflare Workers Static Assets + SSL).
- Cancelled matches (`CANCELLED` / `CANCELED`) are excluded from all public views and listings.

## Backend Rules

- Connects exclusively to the live Revora Supabase project (`soqgylafkwrrvlvuwbhw`).
- Never uses a `service_role` key on the frontend.
- Never updates `wallet_accounts`, `wallet_ledger`, or `users.wallet_balance` directly. Uses existing RPCs:
  - `deduct_tournament_entry_fee`
  - `get_tournament_room_access` / `get_tournament_match_room_access`
  - `submit_manual_deposit` (with screenshot upload to private bucket `deposit-screenshots`)
  - `request_withdrawal`
  - `register_championship_team`
  - `mark_notification_read` / `mark_all_notifications_read`
- Calls the existing read-only `revora-ai-assistant` Edge Function with the authenticated user JWT.
- Ad slots (`<AdSlot />`) are gated by `VITE_ADS_ENABLED` and placed strictly on Home (below banners) and Tournament Details (below rules).
