# TABLET TIME — Medication & Caregiver Adherence Platform

A full-stack MERN healthcare application for medication scheduling, stock tracking, caregiver monitoring, real-time Socket.IO synchronization, Web Push reminders, and platform administration.

---

## Project Architecture

```text
TABLET TIME/
├── backend/                  # Node.js + Express + MongoDB Atlas + Socket.IO + Web Push
├── patient-website/          # React + Vite + Tailwind CSS (Mobile-first Patient Portal)
├── caregiver-admin-website/  # React + Vite + Tailwind CSS (Caregiver & Admin Portals)
├── docs/API.md               # REST API reference
└── render.yaml               # Render deployment blueprint for backend
```

---

## Key Features

- **Unified Passwordless OTP Authentication:** Mobile (country code + 6-digit OTP via Twilio/MSG91) and Email OTP (SMTP/Nodemailer), salted HMAC-SHA256 OTP hashing, 5-minute expiry, 30–60s resend cooldown, 5-attempt lockout, IP rate limiting, rotating `httpOnly` refresh sessions, and strict role/portal isolation (`patient` vs `caregiver`/`admin`, with admin created only via secure seeding).
- **Patient Portal (`patient-website`):** Mobile-first dashboard, multi-slot meal/custom medicine schedules, Cloudinary image uploads, chronological daily schedule (`Taken` / `Skip` / `Snooze`), automatic stock deduction & low-stock alerts, daily/weekly/monthly history, doctor appointments, emergency contacts, timezone & notification settings, and caregiver linking ID management.
- **Caregiver Portal (`caregiver-admin-website`):** Multi-patient linking via secure Patient Linking ID, live adherence dashboard, real-time Socket.IO updates, Recharts daily/weekly/monthly adherence reports, appointment & stock monitoring, emergency contacts directory, and alert notifications.
- **Real-Time & Background Scheduler:** Socket.IO instant dose sync, Web Push API + Service Workers (`sw.js`), timezone-aware server scheduler with deduplication keys, paused-medicine exclusion, and 1-day-before + same-day appointment reminders.
- **Admin Console (`caregiver-admin-website`):** User search/filtering, account activation/deactivation, platform monitoring & problem resolution, global settings & maintenance mode, and immutable audit logs.

---

## Local Setup

### 1. Backend
```powershell
cd backend
cp .env.example .env
# Edit backend/.env with your MONGODB_URI, Cloudinary, SMS/SMTP, and VAPID keys
npm install
npm run seed:admin
npm run dev
```
> In `NODE_ENV=development`, if `MONGODB_URI` is left as the placeholder, the backend starts with a temporary in-memory MongoDB instance and enables the **Dev Test OTP** banner (automatically disabled in `NODE_ENV=production`).

### 2. Patient Website
```powershell
cd patient-website
cp .env.example .env
npm install
npm run dev
# Runs on http://localhost:5173
```

### 3. Caregiver & Admin Website
```powershell
cd caregiver-admin-website
cp .env.example .env
npm install
npm run dev
# Runs on http://localhost:5174
```

---

## Automated Tests

Run the full backend integration test suite (covering auth, patient APIs, caregiver multi-patient isolation, real-time Socket.IO, Web Push, scheduler deduplication, and admin permissions):
```powershell
cd backend
npm test
```

See [docs/API.md](docs/API.md) for endpoint documentation.

---

## Production Deployment Guide

1. **MongoDB Atlas:** Create a cluster, whitelist Render outbound IPs (or `0.0.0.0/0` with strong credentials), and copy your connection string into `MONGODB_URI`.
2. **Cloudinary:** Copy `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` from your Cloudinary dashboard.
3. **VAPID Keys (Web Push):** Generate once via `npx web-push generate-vapid-keys` and set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`.
4. **Backend on Render:** Deploy `backend/` using [render.yaml](render.yaml) (or create a Node Web Service with `rootDir: backend`, `buildCommand: npm install`, `startCommand: npm start`). Set `NODE_ENV=production`, `ENABLE_DEV_OTP=false`, `PATIENT_CLIENT_URL`, and `CAREGIVER_ADMIN_CLIENT_URL` to your Vercel URLs. Run `npm run seed:admin` via Render Shell once.
5. **Patient Website on Vercel:** Import repo, set Root Directory to `patient-website`, and set `VITE_API_URL=https://<render-url>/api` and `VITE_SOCKET_URL=https://<render-url>`. Uses [patient-website/vercel.json](patient-website/vercel.json).
6. **Caregiver & Admin Website on Vercel:** Create a second Vercel project with Root Directory `caregiver-admin-website`, setting `VITE_API_URL` and `VITE_SOCKET_URL` to the same Render backend URL. Uses [caregiver-admin-website/vercel.json](caregiver-admin-website/vercel.json).
