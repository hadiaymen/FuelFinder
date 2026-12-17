# PETRO — Web Frontend

Web frontend for PETRO (formerly CampusFuel / FuelFinder): campus petrol
delivery for CUSAT School of Engineering. React + TypeScript + Vite +
Tailwind CSS, styled to the PETRO Stitch design system
(`~/workspace/research/petro-rebrand/stitch/stitch_campus_fuel_design_system/`):
charcoal `#2C2C2E`, sky-blue `#0099FF`, soft-grey `#EAEAEA`, muted-slate
`#6E6E73`, white; Plus Jakarta Sans (headings/numbers), Inter (labels/body),
JetBrains Mono (order IDs/codes). Tagline: "Fuel when you need it". UI
primitives follow the shadcn/ui (Radix base) pattern — `cva` variants +
Radix Slot/Dialog — adapted to this design system; cosscom/ui (Base UI) was
compared and not used, so the app has a single primitive base (Radix).

## Backend

Live API: `https://petro-zqb6.onrender.com` (Render service `petro` — the
service name is deliberately unchanged; only the user-facing brand changed).
The app calls the backend through a **same-origin `/api` proxy** so the
browser never hits the backend's CORS allow-list:

- Local dev: Vite proxies `/api` to the live backend (or `VITE_API_URL`).
- Production on Vercel: `vercel.json` rewrites `/api/:path*` to the live
  backend; the SPA fallback serves `index.html` for all other routes.

Set `VITE_API_URL` (including the `/api` prefix) only when calling the
backend directly, e.g. local development against a local backend on
`http://localhost:4000/api`.

## Features

- **Splash** (Stitch 01): PETRO mark + tagline, shown briefly on app boot.
- **Student home** (Stitch 03): greeting, live price per litre, charcoal
  hero card (selected quantity, delivery fee, total), quantity tiles with
  live prices, campus map tab, dark bottom-nav dock (Home / Orders /
  History / Profile).
- **Order flow** (Stitch 06): radial quantity + price display, real Leaflet
  + OpenStreetMap campus map with approved delivery points and device
  geolocation (campus-boundary validation), checkout with the exact backend
  quote, UPI or Cash, delivery PIN shown once. Duplicate submits are
  prevented (button disables while submitting + one idempotency key per
  checkout).
- **Order tracking** (Stitch 08): progress ring + stage tiles derived from
  the real backend status (polled every 30 s — live push is not implemented
  server-side; Socket.IO is a stub). No fake live map movement.
- **Orders / history / profile**: filter tabs (all / active / completed /
  cancelled / history), payment details, student details, verification
  status, support, privacy & terms, logout.
- **Admin**: dashboard overview, orders with bucket filters and pagination,
  order status changes (allowed transitions only; 4-digit PIN required to
  complete; cash collection confirmation), student verification, pricing and
  quantity management, payment records (including submitted UTRs + Confirm
  UPI payment), service-area and locations, service settings, Telegram
  notification logs with retry.
- **Payments — Direct UPI (no gateway, no Razorpay)**: `POST
  /api/payments/initiate` returns the merchant UPI ID + intent URL + QR
  payload; the customer submits the UTR; the admin confirms only after
  checking their own GPay/bank. Submitting a UTR never marks an order paid.
- **Auth**: email + password + admin approval (see OTP note below). No OTP
  screen is faked.

## OTP

The spec asks for OTP verification, but the backend has no OTP provider
(no SMS/email OTP service, no Twilio/MSG91 account) and no new paid account
was created for this work. The existing email + password + admin-approval
flow is kept, and no OTP screen is shown. Wiring real OTP needs a provider
account and a backend change — intentionally not done here.

## Known gaps (backend)

- No delivery-operator API exists, so there is no delivery-operator UI and
  no live courier tracking.
- Socket.IO real-time tracking is a stub server-side; the web app polls.
- No password-reset flow exists in the backend.

## Development

```bash
cd apps/web
npm install
npm run dev        # http://localhost:5173 (proxies /api to the live backend)
npm run build      # typecheck + production build
npm run preview    # serve the production build locally
```

## Deploy (Vercel)

```bash
cd apps/web
npm run build
# deploy the built output with the Vercel connector (create_deployment),
# or link the project and deploy from the repo.
```

`vercel.json` holds the `/api` proxy rewrites and the SPA fallback.

## Rebrand notes

Renamed (user-facing): package name `campusfuel-web` → `petro-web`,
app name, browser title, PWA manifest + icons, splash, nav, auth screens,
admin branding, docs, localStorage token key `campusfuel.token` →
`petro.token` (existing sessions sign in again once). Deliberately left
unchanged: Render service name (`petro`), Vercel project, backend API
paths, database, QR routes (`/api/public/qr/*`).
