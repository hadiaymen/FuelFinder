# CAMPUS FUEL — Implementation Tasks Checklist

## PHASE 1 — Foundation
- [x] Inspect workspace and available dev tools
- [x] Create `PROJECT_ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `TASKS.md`
- [x] Set up `backend/` (Node.js, Express, TypeScript, Socket.IO, Prisma ORM)
- [x] Define all 17 database models in `prisma/schema.prisma` (+ `schema.postgresql.prisma`)
- [x] Run initial DB push/migration and seed Primary Admin, Collaborator Admin, demo student, campus locations, quantities, and pricing
- [x] Implement Authentication, RBAC, student approval gate, and rate limiting
- [x] Scaffold `apps/mobile/` (Expo + React Native + TypeScript + Expo Router + NativeWind)
- [x] Test backend TypeScript compilation and authentication API endpoints

## PHASE 2 — Student Application (Android)
- [ ] Screen 1: Splash screen with custom CAMPUS FUEL logo & tagline
- [ ] Screen 2: Student registration, login, verification status screen, profile management
- [ ] Screen 3: Uber-inspired Home screen (full-screen interactive map, bottom sheet, service indicator)
- [ ] Screen 4: Petrol quantity selection (1L, 1.5L, 2L, 3L) with live paise pricing breakdown
- [ ] Screen 5: Delivery location (GPS + map pin + campus presets + geofence rejection)
- [ ] Screen 6: Order confirmation with duplicate submission guard

## PHASE 3 — Order Management
- [ ] Order creation endpoint with backend geofence & price snapshot
- [ ] Order tracking screen (Socket.IO live updates + all 6+ states)
- [ ] Order history screen & order details view

## PHASE 4 — Telegram Integration
- [ ] Telegram Bot API service (2 admin chat IDs / group, retries, dedup logs)
- [ ] Formatted order notification with Google Maps link
- [ ] Admin commands (`/start`, `/orders`, `/pending`, `/today`, `/status ORDER_ID`) with chat ID authorization

## PHASE 5 — Admin Dashboard
- [ ] Responsive React + Vite + Tailwind admin web dashboard (`apps/admin/`)
- [ ] All 12 sections (Overview, Incoming/Active/Completed/Cancelled Orders, Students, Pricing, Locations, Payments, Analytics, Telegram, Compliance Switch)

## PHASE 6 — Payments
- [ ] Razorpay test mode + simulated dev payment flow + HMAC webhook verification
- [ ] Payment records & duplicate/failed transaction handling

## PHASE 7 — Android Release & Distribution
- [ ] Configure EAS / Android APK build
- [ ] Build & test APK
- [ ] Create `apps/web/` download landing page with QR code & install instructions

## PHASE 8 — Production Readiness
- [ ] End-to-end security & geofence tests
- [ ] Full order + Telegram + Socket.IO verification
- [ ] Regulatory & compliance switch verification
