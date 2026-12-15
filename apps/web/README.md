# CampusFuel — Web Frontend

Web frontend for CampusFuel (FuelFinder): campus petrol delivery for CUSAT
School of Engineering. React + TypeScript + Vite + Tailwind CSS, styled with
the CampusFuel earthy-luxury palette (espresso / mocha / taupe / warm grey /
cream) from `apps/mobile/src/theme/colors.ts`. UI primitives follow the
shadcn/ui (Radix base) pattern — `cva` variants + Radix Slot/Dialog — adapted
to this design system; cosscom/ui (Base UI) was compared and not used, so the
app has a single primitive base (Radix).

## Backend

Live API: `https://petro-zqb6.onrender.com` (Render service `petro`).
The app calls the backend through a **same-origin `/api` proxy** so the
browser never hits the backend's CORS allow-list:

- Local dev: Vite proxies `/api` to the live backend (or `VITE_API_URL`).
- Production on Vercel: `vercel.json` rewrites `/api/:path*` to the live
  backend; the SPA fallback serves `index.html` for all other routes.

Set `VITE_API_URL` (including the `/api` prefix) only when calling the
backend directly, e.g. local development against a local backend on
`http://localhost:4000/api`.

## Features

- **Public landing**: live service status, price per litre, delivery charge,
  service area, quantities and campus delivery points from
  `GET /api/public/config` — with an honest error state when the server is
  unhealthy instead of fake data.
- **Student**: register / login (JWT in localStorage), account verification
  state, place an order (quote → create → delivery PIN shown once), my
  orders with 30-second polling refresh (live push is not implemented
  server-side — Socket.IO is a stub), order detail with status timeline and
  cancel, real Razorpay UPI checkout when the backend has a key configured.
- **Admin**: dashboard overview, orders with bucket filters and pagination,
  order status changes (allowed transitions only; 4-digit PIN required to
  complete; cash collection confirmation), student verification, pricing and
  quantity management, payment records, service-area and locations, service
  settings.
- **Payments**: real flow through `POST /api/payments/initiate` + Razorpay
  Checkout, confirmed only when the order flips to `PAYMENT_CONFIRMED` via
  the server webhook. If the backend has no Razorpay key configured (it
  falls back to `rzp_test_demo_key`), the UI says so honestly instead of
  opening a fake checkout. The demo `/simulate-upi` endpoint is deliberately
  **not** exposed in the UI.

## Known gaps (backend)

- No delivery-operator API exists, so there is no delivery-operator UI.
- Socket.IO real-time tracking is a stub server-side; the web app polls.
- The live backend's database-backed endpoints currently return 500 (the
  production Prisma client is generated from the SQLite schema while the
  database is Postgres — see the audit report). Until that is fixed, the
  landing page shows its error state and ordering cannot work against the
  live backend. The frontend itself is verified against a local backend
  (see `~/workspace/research/backend-audit/FuelFinder-WEB-IMPLEMENTATION.md`).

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
