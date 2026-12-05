# MaternalCare Plus — Desktop (Hospitals) & Android (Mothers & Partners) Guide

MaternalCare Plus provides two dedicated native client apps backed by the Next.js + Neon + Clerk platform:

1. **Windows Desktop App (`desktop/`)** — For **Hospitals, Midwives, and Clinical Staff** (`/dashboard/hospital`).
2. **Android App (`mobile/`)** — For **Pregnant Women & Partners/Fathers** (opens on the homepage `/` so users can view MaternalCare+ and tap **Sign In**, which routes signed-in mothers to `/dashboard/pregnant-woman` and partners to `/dashboard/father`).

---

## 1. Hospital Windows Desktop App (`desktop/`)

Built with **Electron** and **electron-builder** targeting Windows x64 (`.exe` NSIS installer + portable executable).

### Features
- Dedicated hospital console window loading `/dashboard/hospital` (Clerk auth, `ShiftCodeGate`, 8-hour `SessionTimeoutGuard`, Pusher real-time messaging, UploadThing lab/scan attachments).
- Windows System Tray & optional minimize-to-tray.
- Native print dialog (`Ctrl+P` or **Print** button) for MCH books and monthly audit reports.
- Configurable **Server & App Settings** (`Ctrl+,`) to switch between Production Cloud (`https://maternalcareplus.vercel.app`), a custom hospital URL, or Local Dev (`http://localhost:3000`).
- **Online-First + Offline-Capable Vault & Outbox**:
  - `GET /api/hospital/sync` caches active facility pregnancies, patients, appointments, vitals, and labs in IndexedDB and mirrors them to disk (`%APPDATA%/MaternalCare Plus Hospital/hospital-data/`).
  - `POST /api/hospital/offline-mutations` replays queued Quick Vitals, ANC Visits, Lab/Scan Results, and Next Visit Scheduling automatically when connectivity returns.
  - `desktop/offline.html` displays the disk-cached facility patients if launched without internet.

### Commands
```powershell
cd desktop
npm install

# Run against configured server URL
npm start

# Run against local Next.js dev server (http://localhost:3000)
npm run start:local

# Build Windows NSIS installer (.exe) and portable .exe into desktop/dist/
npm run dist:win
```

---

## 2. Pregnant Woman & Partner Android App (`mobile/`)

Built with **Capacitor** (`@capacitor/android`, appId `com.maternalcareplus.app`, appName `MaternalCare+`) opening the MaternalCare+ homepage (`/`), where hospital-onboarded mothers and partners tap **Sign In** and route automatically to `/dashboard/pregnant-woman` or `/dashboard/father`.

### Features
- Role-aware routing for **Pregnant Women** (pregnancy tracker, Digital MCH Book, appointments, lab results, midwife chat, partner invite) and **Partners/Fathers** (shared progress, partner checklist, read-only MCH book).
- **Online-First + Offline Maternal Health Card**:
  - `GET /api/patient/sync` caches the mother's pregnancy timeline, EDD, blood type, allergies, medications, clinic contact/phone, upcoming visit, latest vitals, and recent lab results locally (`lib/offline-patient-store.ts` + `components/patient/OfflinePatientBar.tsx`).
  - `mobile/www/index.html` provides an offline launch screen showing the saved Maternal Health Card summary, Partner Invitation Sign-Up (`/sign-up/partner`), and connection retry.

### Sync & Build Commands
```powershell
cd mobile
npm install

# Sync web config & plugins to mobile/android/
npm run sync

# Or configure for local Android Emulator dev (http://10.0.2.2:3000)
npm run sync:dev

# Open in Android Studio to run on emulator/device or build signed APK / AAB
npm run open:android
```

### Building an APK / AAB from CLI
Requires JDK 17+ (`JAVA_HOME`) and Android SDK (`ANDROID_HOME`):
```powershell
cd mobile/android
.\gradlew assembleDebug
# Release bundle: .\gradlew bundleRelease
```
