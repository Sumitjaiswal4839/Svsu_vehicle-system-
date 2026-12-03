# SVSU Gate Pass — Student App (Expo / React Native)

Yeh app **Svsu-Control-Center** ke student portion (login, register, digital
gate pass QR, gate QR scan for entry/exit, profile, activity history, forgot
password) ka mobile (Android + iOS) version hai — **Expo Router** se bana hai.

Yeh app isi repository ke Next.js backend API se connect hota hai. Student
login ke baad access token device ke SecureStore me save hota hai aur API
requests `Authorization: Bearer` ke through authenticate hoti hain:

- `POST /api/auth/student/login`
- `POST /api/auth/student/reset-password`
- `POST /api/auth/logout`
- `GET / POST / DELETE /api/profile`
- `POST /api/student/scans`
- `GET /api/notifications`
- `POST /api/feedback`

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

Native camera/QR-scanner features (`expo-camera`) ke liye **development
build** (`npx expo run:android` / `npx expo run:ios`) ya `eas build` use
karna better rahega production ke liye — Expo Go me bhi camera kaam karta
hai, but final APK/IPA ke liye dev build recommended hai.

## 4. APK / IPA banane ke liye

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --platform android   # APK/AAB
eas build --platform ios       # IPA (Apple Developer account required)
```

## App structure

```
app/
  _layout.tsx        Root stack (expo-router)
  index.tsx           Splash — checks session, redirects to login/dashboard
  login.tsx            Student login (roll no + password + captcha)
  forgot-password.tsx  Reset password via roll no + vehicle no
  register.tsx          3-step registration / edit profile
  dashboard.tsx          QR Pass / Profile / Activity tabs + gate QR scanner
components/
  CameraCaptureField.tsx  Camera/gallery capture -> base64 data URI
  QRScannerModal.tsx      Full-screen camera QR scanner (entry/exit gate)
  MathCaptcha.tsx          Same math captcha as web app
  FormField.tsx / SelectField.tsx / PrimaryButton.tsx  Shared UI
lib/
  api.ts            fetch wrapper with Bearer-token authentication
  auth.ts            SecureStore session flag and access token
  config.ts           API_BASE_URL resolution
  buildingLogic.ts     Ported 1:1 from web app's lib/building-logic.ts
  validation.ts         Ported 1:1 from web app's lib/validation.ts
  theme.ts               Shared color tokens (matches web app's dark theme)
  types.ts                 Shared TypeScript types
```

## Live API and test mode

Test mode is off by default. To preview screens without backend calls, set
`EXPO_PUBLIC_TEST_MODE=true` or enable the bypass in the app. Student scan
requests use a student-only API route; guard-only web entry/exit APIs are not
used by the mobile app.

## ⚡ Test Mode Bypass (Preview & Fast Development)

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

## What's NOT included

Guard/admin/visitor portions of the original project (`app/admin`,
`app/login`, `app/entry`, `app/exit`, `app/visitor-entry`, admin API routes)
are intentionally **not** ported — you asked only for the student side.

