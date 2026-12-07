# SVSU Gate Pass — Student App (Expo / React Native)

Yeh app **Svsu-Control-Center** ke student portion (login, register, digital
gate pass QR, gate QR scan for entry/exit, profile, activity history, forgot
password) ka mobile (Android + iOS) version hai — **Expo Router** se bana hai.

Yeh app isi repository ke Next.js backend API se connect hota hai. Student
login ke baad access token device ke SecureStore me save hota hai aur API
requests `Authorization: Bearer` ke through authenticate hoti hain:

- `POST /api/auth/student/login`
- `POST /api/auth/student/guard-otp/request`
- `POST /api/auth/student/guard-otp/verify`
- `POST /api/auth/student/reset-password`
- `POST /api/auth/logout`
- `GET / POST / DELETE /api/profile`
- `GET /api/profile/qr`
- `POST /api/student/scans`
- `GET /api/notifications`
- `POST /api/feedback`
- `POST /api/issue-reports`

## 1. Setup

```bash
cd svsu-student-expo
npm install
```

Dependencies Expo SDK 58 ke liye configured hain.

## 2. Backend URL configure karo

Backend (Svsu-Control-Center) deploy hona chahiye (Vercel ya kahin bhi) taaki
mobile device usse hit kar sake — `localhost` sirf simulator me chalega, real
device pe nahi.

`.env.example` ko `.env` me copy karo. Deployed backend URL pehle se set hai:

```powershell
Copy-Item .env.example .env
```

Physical phone/local emulator use karte waqt `EXPO_PUBLIC_API_BASE_URL` ko
computer ke LAN URL (for example `http://192.168.1.20:3000`) par set karo.
Physical phone par `localhost` use na karein. Live API ke liye
`EXPO_PUBLIC_TEST_MODE=false` rakhein.

## 3. Run

```bash
npx expo start
```

- `a` — Android emulator/device
- `i` — iOS simulator (macOS only)
- Ya Expo Go app se QR scan karo (development build).

Native camera/QR-scanner features (`expo-camera`) final APK mein included
rahte hain. Release APK ke liye neeche diya EAS `preview` build profile use
karein; `npx expo run:android` sirf local development ke liye hai.

## 4. APK / IPA banane ke liye

```bash
npx eas-cli login
npx eas-cli build --profile preview --platform android
```

`preview` profile signed sideloadable APK banata hai aur live HTTPS backend
use karta hai. Store release ke liye Android App Bundle (AAB) banane ko
`npx eas-cli build --profile production --platform android` chalayein. EAS
account mein Android signing credentials configured hone chahiye.

## App structure

```
app/
  _layout.tsx        Root stack (expo-router)
  index.tsx           Splash — checks session (clears only on 401), redirects to login/tabs
  login.tsx            Student login (roll no + password + captcha)
  forgot-password.tsx  2-step password reset via Guard Desk OTP
  register.tsx          3-step registration (Step 3 Guard OTP verification) / edit profile
  maintenance.tsx       Maintenance mode screen
  (onboarding)/         Welcome, logo, permissions, and onboarding terms
  (settings)/           Settings, FAQ, feedback, issue-report, notifications, legal pages
  (tabs)/               Session-guarded Tabs: Gate Pass QR, Scanner, History, Profile/ID Card
components/
  CameraCaptureField.tsx  Camera/gallery capture -> resized JPEG data URI
  QRScannerModal.tsx      Full-screen camera QR scanner (dev-only simulate controls)
  MathCaptcha.tsx          Same math captcha as web app
  FormField.tsx / SelectField.tsx / PrimaryButton.tsx / SuccessTickModal.tsx  Shared UI
lib/
  api.ts            fetch wrapper with Bearer-token authentication & generic prod errors
  auth.ts            SecureStore session flag and access token
  config.ts           API_BASE_URL resolution (enforces HTTPS in production)
  buildingLogic.ts     Ported 1:1 from web app's lib/building-logic.ts
  useProfile.ts        Profile loader (401-only logout; preserves session on network drop)
  testMode.ts / testMode.production.ts  Dev-only mock mode (disabled in production via Metro)
  demoData.ts / demoData.production.ts  Dev-only demo credentials (stripped in production)
  validation.ts         Synced 12–64 char password & vehicle format validators
  theme.ts               Shared color tokens (matches web app's dark theme)
  types.ts                 Shared TypeScript types
metro.config.js            Swaps testMode/demoData to *.production.ts in release builds
```

Registration photos are resized to a maximum 1600px edge and JPEG-compressed
before upload. The backend stores profile, vehicle-document, visitor, and entry
photos in Cloudinary; configure the Cloudinary credentials on the backend, not
in Expo or the APK.

## Live API and test mode

Test mode is off by default and is available only in development builds.
Release APK/AAB builds use the live backend; student scan requests use a
student-only API route, not the guard-only web entry/exit APIs.

In live mode, the student gate-pass QR is signed by the backend, refreshed
automatically, and expires after 60 seconds. Saved images and screenshots
expire with the QR and cannot be used as offline passes. Test Mode displays a
demo QR that is not valid at a real gate.

## Test Mode Bypass (Development Only)

Agar backend server start nahi hai ya preview dekhne / changes test karne me dikkat aa rahi hai, toh **Test Mode Bypass** enabled hai:

1. **Instant 1-Click Bypass:**
   - App open hote hi ya Login screen par ek prominent button hai: **"⚡ Enter Test Mode (Skip Login)"**.
   - Ise dabate hi login, captcha aur onboarding bypass ho jate hain aur seedhe **Gate Pass, Profile aur History tabs** khul jate hain.

2. **Auto-Fill Demo Credentials:**
   - Login screen pe **"Auto-Fill Demo Credentials & Captcha"** button dabakar Roll No (`21001015099`), password aur solved captcha fill karke normal sign-in flow bhi test kar sakte hain.

3. **Offline Mock Backend (Zero Network Dependency):**
   - Test mode me `/api/profile`, `/api/entry`, `/api/exit`, `/api/maintenance`, `/api/notifications`, etc. sab locally simulate hote hain.
   - Profile edit karoge toh changes persist rahenge.
   - Gate QR scanner me **"⚡ Simulate Entry"** aur **"⚡ Simulate Exit"** buttons hain, bina physical QR print kare testing ke liye.

4. **Settings Controls:**
   - **Settings** screen me "Developer & Test Mode" section me Test Mode on/off kar sakte hain, campus presence toggle kar sakte hain, ya mock data reset kar sakte hain.

5. **Configuration (.env):**
   ```env
   EXPO_PUBLIC_TEST_MODE=false
   EXPO_PUBLIC_API_BASE_URL=https://svsu-vehicle-info.vercel.app
   ```

## Security & Privacy Controls (Dec 2026)

- **Guard-Verified OTP Flow:** Registration (Step 3) and Forgot Password submit requests to the campus Guard OTP Desk (`/otp-desk`) so a guard checks the student's details, photos, and physical ID card before revealing the 6-digit OTP.
- **Screen-Capture Protection:** `expo-screen-capture` blocks screenshots and screen recordings while viewing the Profile / Digital Identity Card and RC/ID document screens.
- **Minimal Android Permissions:** `app.json` requests only `CAMERA` and `READ_MEDIA_IMAGES` with `microphonePermission: false` on `expo-camera`.
- **Production Guards:** `metro.config.js` swaps `testMode.ts` and `demoData.ts` to empty/disabled production stubs, `lib/config.ts` enforces `https://` in release builds, `lib/api.ts` hides raw server/URL details in production, `app/(tabs)/index.tsx` uses randomized QR share filenames and deletes temp files after sharing, and `useProfile.ts` only clears the session on `401` responses.

## What's NOT included

Guard/admin/visitor portions of the original project (`app/admin`,
`app/login`, `app/entry`, `app/exit`, `app/visitor-entry`, admin API routes)
are intentionally **not** ported — you asked only for the student side.

