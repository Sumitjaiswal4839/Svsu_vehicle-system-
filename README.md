# SVSU Vehicle Security System (SV-VSS)

A QR-based vehicle management system for SVSU Campus. Automates entry/exit of vehicles using digital gate passes, ensuring security and efficiency at scale (5,000+ students).

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?style=for-the-badge&logo=prisma)
![Supabase](https://img.shields.io/badge/Supabase-Database-3ECF8E?style=for-the-badge&logo=supabase)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript)

---

## Project Overview

SV-VSS provides a triple-role architecture:

- **Student Portal** — Register vehicle, generate a permanent QR gate pass, track entry/exit history.
- **Guard Control Center** — Real-time dashboard, QR scanner for student entry, visitor management.
- **Admin Panel** — Guard authorization, session management, audit logs, system statistics.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| ORM | Prisma 7 (with `prisma.config.ts`, no `url` in schema) |
| Database | Supabase PostgreSQL |
| Auth | JWT via `jose`, HttpOnly cookies |
| Styling | Tailwind CSS v4 |
| Animations | Framer Motion |
| Storage | Cloudinary (photos), Supabase Storage (app release files) |
| Language | TypeScript (strict mode) |

---

## Prerequisites

- Node.js 20+
- npm 10+
- A Supabase project with PostgreSQL database
- A Cloudinary account for photo uploads

---

## Local Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/svsu-vehicle-info.git
   cd svsu-vehicle-info
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Fill in all required values (see table below).

4. **Generate Prisma client:**
   ```bash
   npx prisma generate
   ```

5. **Push schema to database (first time):**
   ```bash
   npx prisma db push
   ```
   For an existing database, run this after pulling schema changes and before deploying. It adds the unique QR-use field required to prevent a student pass from authorizing multiple entries.

6. **Seed default admin/guard accounts:**
   ```bash
   npm run seed
   ```

7. **Seed gate and building locations (for guard assignment):**
   ```bash
   npm run seed:buildings
   ```
   Assign each guard to the matching location in the admin dashboard so student
   scans at that location appear in the guard's dashboard.

8. **Start development server:**
   ```bash
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000).

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | Supabase PostgreSQL connection string (with `?sslmode=require`) |
| `DATABASE_CA_CERT_BASE64` | For verified Supabase TLS | Base64-encoded Supabase database root certificate; keeps TLS certificate verification enabled |
| `JWT_SECRET` | ✅ | Secret key for signing JWTs (min 32 chars, random) |
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Supabase anonymous/public API key |
| `CLOUDINARY_CLOUD_NAME` | ✅ | Cloudinary cloud name (server-side only) |
| `CLOUDINARY_API_KEY` | ✅ | Cloudinary API key (server-side only) |
| `CLOUDINARY_API_SECRET` | ✅ | Cloudinary API secret (server-side only; never expose in the app) |
| `GMAIL_USER` | For student email verification | Gmail sender address used by the server |
| `GMAIL_OAUTH_CLIENT_ID` | For student email verification | Google OAuth client ID for Gmail API access |
| `GMAIL_OAUTH_CLIENT_SECRET` | For student email verification | Google OAuth client secret (server-side only) |
| `GMAIL_OAUTH_REFRESH_TOKEN` | For student email verification | OAuth refresh token with `https://www.googleapis.com/auth/gmail.send` scope (server-side only) |
| `NEXT_PUBLIC_APP_URL` | ⚠️ | Public URL of the app (e.g. `https://your-app.vercel.app`) |
| `NODE_ENV` | auto | Set to `production` by Vercel automatically |

> **Security:** `JWT_SECRET` must be set. The app will throw an error at startup if it is missing — there is no fallback.
> Photos are uploaded as authenticated Cloudinary assets. Photo-reading APIs apply their session/role checks before returning five-minute signed download links. Anyone holding a valid link can use it until it expires, so keep the Cloudinary API secret only in server environments.
> To enable verified Supabase TLS, download the root certificate from **Supabase Dashboard → Database Settings → SSL Configuration**, base64-encode the PEM file, and set it as `DATABASE_CA_CERT_BASE64` in Vercel. On Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\to\prod-ca-2021.crt"))`.
> Gmail delivery uses the Gmail API over HTTPS (not SMTP, which may be blocked from serverless hosts). In Google Cloud, enable the Gmail API, configure OAuth consent, and create OAuth credentials. Authorize the sender account with the `https://www.googleapis.com/auth/gmail.send` scope and store the resulting refresh token as the sensitive `GMAIL_OAUTH_REFRESH_TOKEN` variable in Vercel. Set `GMAIL_USER`, `GMAIL_OAUTH_CLIENT_ID`, and `GMAIL_OAUTH_CLIENT_SECRET` there as well; never expose credentials in the Expo app or `EXPO_PUBLIC_` variables. Gmail's send scope requires Google OAuth consent and may require app verification for broad external use; refresh tokens from an OAuth consent screen left in Testing mode can expire. Email OTP expires after 10 minutes and is limited to five attempts per rate-limit window.

### Student email verification & Guard OTP Desk database changes

Before deploying updates to an existing production database, back it up and apply the idempotent migration statements at the bottom of [`supabase_schema.sql`](./supabase_schema.sql) (or run `npx prisma db push`). They add nullable `email` / `emailVerifiedAt` fields on `UserVehicleProfile` (preserving existing student accounts), the `StudentEmailOtp` table, and the `GuardOtpRequest` table.

For the **Guard-Verified OTP Desk** (`/otp-desk`) used by student registration and password reset, email is optional during registration; registration and password-reset OTPs are encrypted at rest (`AES-256-GCM`), expire after 10 minutes, and remain locked until an authorized guard or admin inspects the student's details/photos on `/otp-desk` and clicks **Verify Identity & Reveal OTP**.

---

## Available Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest unit test suite |
| `npm run seed` | Seed default admin and guard accounts |
| `npm run seed:buildings` | Seed gate and building locations |
| `npm run migrate` | Deploy Prisma migrations (`prisma migrate deploy`) |
| `npm run migrate:dev` | Create and apply a new migration (`prisma migrate dev`) |

---

## API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/login` | — | Guard/Admin login |
| POST | `/api/auth/student/login` | — | Student login |
| POST | `/api/auth/student/email-otp/send` | — | Send a student registration email verification code |
| POST | `/api/auth/student/email-otp/verify` | — | Verify a student registration email code |
| POST | `/api/auth/student/guard-otp/request` | — | Request a Guard OTP for student registration or password reset |
| POST | `/api/auth/student/guard-otp/verify` | — | Verify a guard-approved registration OTP |
| POST | `/api/auth/student/reset-password` | — | Student password reset (requires guard-approved OTP; revokes sessions) |
| GET/PATCH | `/api/guard/otp-requests` | Guard/Admin session | List pending/approved OTP requests and approve/reject with audit log |
| POST | `/api/auth/logout` | Cookie | Logout (clears session) |
| GET | `/api/auth/refresh` | Cookie | Refresh access token |
| GET | `/api/dashboard` | Guard cookie | Live dashboard data (paginated) |
| POST | `/api/entry` | Guard cookie | Register vehicle entry |
| POST | `/api/exit` | Guard cookie | Register vehicle exit |
| POST | `/api/student/scans` | Student session | Record a student's own gate/building scan (rate-limited per student) |
| GET/POST | `/api/profile` | Student session | Get or create/update student profile |
| GET | `/api/profile/qr` | Student session | Get refreshed signed 60-second student QR pass |
| DELETE | `/api/profile` | Student session | Delete account (GDPR) |
| POST | `/api/visitor/entry` | Guard cookie | Register temporary visitor |
| GET | `/api/buildings` | — | List all buildings (cached 1h) |
| GET/POST | `/api/feedback` | Admin / Public+Student | List feedback (Admin) or submit feedback (auto-derives student identity if logged in) |
| POST/GET | `/api/issue-reports` | Public / Admin | Submit or list issue reports |
| GET | `/api/notifications` | — | Fetch active system notifications |
| GET/POST | `/api/maintenance` | Public / Admin | Check or toggle maintenance mode |
| GET/POST | `/api/admin/app-releases` | Admin session | List or publish mobile app APK releases |
| GET | `/api/admin/stats` | Admin session | System statistics (cached 30s) |
| GET/PATCH/POST | `/api/admin/guards` | Admin session | Manage guards |
| GET/DELETE | `/api/admin/management` | Admin session | Manage students & sessions |
| GET | `/api/admin/audit-logs` | Admin session | Audit log export |
| GET | `/api/admin/verify` | Admin session | Verify student by QR |
| GET | `/api/health` | — | Health check (DB connectivity) |

---

## Architecture Overview

```
app/
├── admin/           # Guard dashboard + Admin panel
├── api/             # All API routes (Next.js Route Handlers)
├── otp-desk/        # Guard & Admin OTP Verification Desk (/otp-desk)
├── profile/         # Student registration & QR gate pass
├── student/         # Student dashboard
├── visitor-entry/   # Temporary visitor form
lib/
├── auth.ts          # Session verification (JWT + active DB Session lookup)
├── audit.ts         # Audit log helper
├── guard-otp.ts     # Guard OTP HMAC hashing + AES-256-GCM encryption helpers
├── jwt.ts           # JWT_SECRET with startup validation
├── logger.ts        # Structured JSON logger
├── prisma.ts        # Prisma client (singleton)
├── rate-limit.ts    # Postgres-backed sliding window rate limiter
├── sanitize.ts      # Input sanitization
├── supabase.ts      # Supabase storage client
├── validation.ts    # Unified 12–64 char password & vehicle format validators
prisma/
└── schema.prisma    # Database schema
prisma.config.ts     # Prisma 7 config (datasource URL)
```

---

## Student Mobile App

The Expo student app lives in [`svsu-student-expo/`](./svsu-student-expo/).
Its `.env.example` points to `https://svsu-vehicle-info.vercel.app` and disables
mock mode by default. See the [mobile setup guide](./svsu-student-expo/README.md)
for local-device configuration and Android/iOS build instructions. Mobile
student API requests use Bearer tokens; web sessions continue to use cookies.

---

## Deployment (Vercel)

1. Push to GitHub.
2. Import the repository in [Vercel](https://vercel.com).
3. Add all environment variables from the table above in the Vercel project settings.
4. Vercel will run `npm run postinstall` (`prisma generate`) automatically.
5. For database migrations, run `npm run migrate` from your local machine or a CI step pointing at the production `DATABASE_URL`.

> **Note on Prisma Migrations:** This project uses Supabase with existing data. For production schema changes, use `npm run migrate:dev` locally to generate migration files, commit them, then run `npm run migrate` in CI/CD to apply them safely.

---

## Security Features

- HttpOnly, `SameSite` cookies for web sessions; mobile access tokens stored in SecureStore
- Active database session verification (`verifyActiveSession`) across guard, student, and all admin routes for immediate revocation on logout
- Guard-Verified OTP Desk (`/otp-desk`) with AES-256-GCM encrypted OTPs, in-person photo/ID review, and automatic revocation of all student sessions on password reset
- Unified 12–64 character password policy (uppercase, lowercase, digit, and special character) enforced on both mobile and backend
- JWT secret validated at startup (no fallback)
- HTTP security headers (X-Frame-Options, CSP, etc.)
- Input sanitization on all string fields
- Rate limiting on login (IP + roll number), registration (`POST /api/profile`), password reset (IP + roll number), OTP endpoints, and student self-scans (5 attempts / 15 min)
- Audit logging for all entry/exit/login/OTP/password-reset events
- GDPR account deletion endpoint

---

## License

Developed for SVSU Campus Security. Unauthorized distribution is prohibited.
