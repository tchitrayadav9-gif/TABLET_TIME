# TABLET TIME — API Documentation

Base URL: `http://localhost:5000/api` (Local) / `https://<your-render-service>.onrender.com/api` (Production)

All protected routes require `Authorization: Bearer <accessToken>` and enforce strict role-based authorization.

---

## 1. Health & Maintenance

- `GET /api/health` — Returns service status, environment, `devOtpEnabled`, and `maintenanceMode`.

---

## 2. Authentication (`/api/auth`)

- `POST /api/auth/register` — Register a `patient` (`portal: "patient"`) or `caregiver` (`portal: "caregiver-admin"`). Admin registration is forbidden publicly.
- `POST /api/auth/send-otp` — Send a hashed 6-digit OTP via `phone` (SMS) or `email` (Email). Enforces 30–60s resend cooldown and IP rate limiting.
- `POST /api/auth/verify-otp` — Verify 6-digit OTP (5-minute expiry, max 5 attempts before lockout). Sets `httpOnly` `refreshToken` cookie and returns `{ accessToken, user, redirectTo }`.
- `POST /api/auth/refresh` — Rotate refresh session cookie and return a fresh `accessToken`.
- `POST /api/auth/logout` — Revoke current session and clear cookie.
- `GET /api/auth/me` — Get current authenticated user.
- `GET /api/auth/sessions` — List active sessions for current user.
- `DELETE /api/auth/sessions/:sessionId` — Revoke a specific session.

---

## 3. Patient Portal (`/api/patient`, Role: `patient`)

- `GET /api/patient/dashboard` — Live summary: today's date, total medicines, scheduled/taken/pending/missed counts, next reminder, upcoming appointments, low-stock alerts.
- `POST /api/patient/upload-image` — Multipart image upload (`image`) to Cloudinary.
- `GET /api/patient/medicines` — List medicines (`?filter=active|paused|low-stock&search=`).
- `POST /api/patient/medicines` — Create medicine with `schedules[]` (`mealCategory`, `foodTiming`, `time`).
- `GET /api/patient/medicines/:id` — Get medicine details.
- `PUT /api/patient/medicines/:id` — Update medicine and reschedule today's pending doses.
- `PATCH /api/patient/medicines/:id/toggle-pause` — Pause or resume medicine schedule.
- `PATCH /api/patient/medicines/:id/stock` — Refill or adjust `remainingStock`, `totalStock`, `lowStockThreshold`.
- `DELETE /api/patient/medicines/:id` — Delete medicine and clean up Cloudinary asset.
- `GET /api/patient/schedule?date=YYYY-MM-DD` — Chronological daily dose schedule.
- `PATCH /api/patient/doses/:doseId/action` — `{ action: "taken" | "skip" | "snooze", snoozeMinutes }`. Marks `taken` (auto-deducts stock) and emits real-time Socket.IO updates to linked caregivers.
- `GET /api/patient/history?period=daily|weekly|monthly&status=all` — Dose history and summary.
- `GET /api/patient/appointments`, `POST`, `PUT /:id`, `DELETE /:id` — Doctor appointments CRUD.
- `GET /api/patient/emergency-contacts`, `POST`, `PUT /:id`, `DELETE /:id` — Emergency contacts CRUD.
- `GET /api/patient/profile`, `PUT /api/patient/profile`, `PUT /api/patient/profile/password` — Profile, timezone, notification preferences, and backup password.
- `GET /api/patient/caregivers`, `POST /api/patient/caregivers/regenerate-id`, `DELETE /api/patient/caregivers/:linkId` — Manage `patientLinkingId` and revoke caregiver access.
- `GET /api/patient/notifications`, `PATCH /:id/read`, `PATCH /read-all` — Patient notifications.

---

## 4. Caregiver Portal (`/api/caregiver`, Role: `caregiver`)

All patient-specific endpoints verify an active `CaregiverLink` in MongoDB.

- `GET /api/caregiver/dashboard` — Aggregated counts, linked patient cards, upcoming appointments, low-stock alerts, recent activity.
- `GET /api/caregiver/patients` — List linked patient cards.
- `POST /api/caregiver/patients/link` — Link a patient immediately by `patientLinkingId`.
- `DELETE /api/caregiver/patients/:patientId` — Unlink a patient.
- `GET /api/caregiver/patients/:patientId/overview` — Permitted patient overview, today's doses, stock, appointments, emergency contacts.
- `GET /api/caregiver/monitoring?patientId=all&date=YYYY-MM-DD` — Chronological medicine monitoring table.
- `GET /api/caregiver/reports?patientId=all&period=daily|weekly|monthly` — Adherence metrics & Recharts trend series.
- `GET /api/caregiver/appointments` — Upcoming & completed appointments across linked patients.
- `GET /api/caregiver/stock` — Medicine stock levels & low-stock alerts.
- `GET /api/caregiver/emergency-contacts` — Emergency contacts for linked patients.
- `GET /api/caregiver/notifications`, `PATCH /:id/read`, `PATCH /read-all` — Caregiver alerts.

---

## 5. Web Push & Support (`/api/notifications`)

- `GET /api/notifications/push/vapid-public-key` — Returns VAPID public key.
- `POST /api/notifications/push/subscribe` — Save browser PushSubscription in MongoDB.
- `POST /api/notifications/push/unsubscribe` — Deactivate PushSubscription.
- `POST /api/notifications/support/report` — Submit a problem report for admin review.

---

## 6. Admin Console (`/api/admin`, Role: `admin`)

- `GET /api/admin/dashboard` — Platform user counts, active/disabled accounts, medicine count, notification stats, open problems.
- `GET /api/admin/users?search=&role=&status=` — Search & filter accounts.
- `GET /api/admin/users/:id` — View safe user profile & aggregate counts.
- `PATCH /api/admin/users/:id/status` — Activate or deactivate account (revokes active sessions & records audit log).
- `GET /api/admin/monitoring` — Recent logins, notification delivery stats, and reported problems.
- `PATCH /api/admin/problems/:id` — Update problem report status (`open`, `investigating`, `resolved`).
- `GET /api/admin/settings`, `PUT /api/admin/settings` — Configure global notifications, default grace period, support contact, and maintenance mode.
- `GET /api/admin/audit-logs` — View admin audit trail.
