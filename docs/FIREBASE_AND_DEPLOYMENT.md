# Firebase & Deployment Guide

## Environment Variables

Copy `.env.example` to `.env` and fill in your Firebase Web App credentials:

```bash
cp .env.example .env
```

Required variables:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_DATABASE_URL`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

Optional variables:
- `VITE_FIREBASE_APPCHECK_SITE_KEY` — reCAPTCHA v3 site key for Firebase App Check
- `VITE_CAMP_EDITION_CODE` — Camp cycle identifier (default: `MEDICAMP-2026`) used to scope duplicate registration locks

> Never commit `.env` to version control. `.gitignore` excludes `.env*` while keeping `.env.example`.

## Firebase Setup

1. Enable **Authentication → Sign-in method → Email/Password** for Admin/Volunteer accounts.
2. Create a **Realtime Database**.
3. Deploy the security rules from `database.rules.json`:
   ```bash
   npx firebase-tools login
   npx firebase-tools use <your-project-id>
   npx firebase-tools deploy --only database
   ```
4. Add authorized admin UIDs in Realtime Database under `/admins/<USER_UID>: true`.

## Security Model (`database.rules.json`)

- Public users can read `/campSettings` and perform atomic registration writes, but **cannot read `/registrations`** (zero public PII exposure).
- Duplicate registrations are blocked server-side via `/registrationLocks/{sha256Key}`.
- Only authenticated users listed in `/admins/{uid}` can read registrations, perform check-ins, or modify camp settings.

## Local Development, Testing & Build

```bash
npm install      # Install dependencies
npm run dev      # Start Vite dev server at http://localhost:3000
npm run lint     # Run TypeScript type check (tsc --noEmit)
npm test         # Run Vitest unit & component tests
npm run build    # Build production bundle into dist/
npm run preview  # Preview production build locally
```
