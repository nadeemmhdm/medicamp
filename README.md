# MEDICAMP — Community Medical Camp Registration Portal

A production-quality, mobile-first, bilingual (**Malayalam & English**) Medical Camp Registration Website built with **React, Vite, TypeScript, Tailwind CSS, Framer Motion**, and **Firebase Authentication + Firebase Realtime Database ONLY** (free Spark plan compatible — no Cloud Firestore, no Firebase Storage, no paid APIs).

## Key Features

- **Instant Bilingual Switching (Malayalam / English)**: Switch the entire UI, department names, validation messages, and QR pass between `ml` and `en` without reloading.
- **Dynamic Admin-Configurable Hero Banner**: Banner title, subtitle, date, venue, hours, visibility toggle, and public image URL are read live from Firebase Realtime Database (`/campSettings/banner`) with local fallback imagery (no Firebase Storage required).
- **Two-Section Registration Form**:
  - **Section 01 — Participant Information**: Full Name, Age, Gender, 10-digit Indian Mobile validation, optional Email, Place/Ward, and optional Emergency Contact.
  - **Section 02 — Medical Profile, Clinics & Blood Donation**: Conditional medical condition checklist & notes, **10 configurable doctor departments** (minimum 1, maximum 2 selections), voluntary blood donation willingness with conditional blood group selector, and required privacy consent.
- **Public Registration Without Login**: Camp attendees never need to sign in. Firebase Authentication is strictly reserved for authorized Admin/Volunteer accounts.
- **Duplicate Prevention & Security**: Client-side submission lock, `sessionStorage` idempotency guard, and server-enforced atomic multi-path writes against `/registrationLocks/{sha256Key}` in `database.rules.json` (zero public PII read access).
- **Local QR Pass & Web Share**: Generates a unique Registration ID (`MC-YYYY-NNNNN`), cryptographic QR token (`MCQR-...`), local PNG QR pass card download, ID clipboard copy, and Web Share API sharing with automatic PNG download fallback.
- **Authorized Volunteer / Admin Portal (`#admin`)**: Email/password sign-in verified against `/admins/{uid}`, live registration table with search/department filters, CSV export, quick QR token / ID check-in verification, banner editor, and 10-department manager.

---

## Firebase Setup Instructions (Spark Free Plan)

1. Create a Firebase project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication → Sign-in method → Email/Password** (for Admin/Volunteer staff only).
3. Create a **Realtime Database** (do **not** use Cloud Firestore or Firebase Storage).
4. Copy `.env.example` to `.env` and fill in your Firebase Web App credentials:
   ```bash
   cp .env.example .env
   ```
5. Deploy the Realtime Database security rules from `database.rules.json`:
   ```bash
   npx firebase-tools login
   npx firebase-tools use <your-project-id>
   npx firebase-tools deploy --only database
   ```
6. Authorize Admin/Volunteer users:
   - Create staff accounts in **Firebase Authentication → Users** and copy each user's `UID`.
   - In **Realtime Database → Data**, add `/admins/<USER_UID>: true`.
7. (Optional) Enable **Firebase App Check** with reCAPTCHA v3 and set `VITE_FIREBASE_APPCHECK_SITE_KEY` in `.env`.

---

## Realtime Database Schema

```json
{
  "admins": {
    "<firebaseAuthUid>": true
  },
  "campSettings": {
    "banner": {
      "titleEn": "string",
      "titleMl": "string",
      "subtitleEn": "string",
      "subtitleMl": "string",
      "dateEn": "string",
      "dateMl": "string",
      "venueEn": "string",
      "venueMl": "string",
      "hoursEn": "string",
      "hoursMl": "string",
      "ctaEn": "string",
      "ctaMl": "string",
      "imageUrl": "string",
      "visible": true,
      "updatedAt": 1737000000000
    },
    "departments": {
      "general-medicine": {
        "id": "general-medicine",
        "order": 1,
        "nameEn": "General Medicine",
        "nameMl": "ജനറൽ മെഡിസിൻ",
        "descriptionEn": "string",
        "descriptionMl": "string",
        "doctorEn": "string",
        "doctorMl": "string",
        "roomLabel": "Desk 01",
        "active": true
      }
    }
  },
  "counters": {
    "registrationSeq": 1
  },
  "registrations": {
    "<pushKey>": {
      "registrationId": "MC-2026-00001",
      "qrToken": "MCQR-...",
      "fullName": "string",
      "age": 42,
      "gender": "female",
      "mobile": "9847012345",
      "place": "Ollur",
      "hasMedicalConditions": false,
      "medicalConditions": [],
      "selectedDepartments": ["general-medicine"],
      "selectedDepartmentNamesEn": ["General Medicine"],
      "selectedDepartmentNamesMl": ["ജനറൽ മെഡിസിൻ"],
      "bloodDonationWillingness": "yes",
      "bloodGroup": "O+",
      "privacyConsent": true,
      "status": "registered",
      "language": "ml",
      "campEdition": "MEDICAMP-2026",
      "createdAt": 1737000000000
    }
  },
  "registrationLocks": {
    "<sha256Hex>": {
      "registrationId": "MC-2026-00001",
      "createdAt": 1737000000000
    }
  },
  "qrIndex": {
    "MCQR-...": {
      "registrationId": "MC-2026-00001",
      "regKey": "<pushKey>",
      "status": "registered",
      "createdAt": 1737000000000
    }
  }
}
```

---

## Development, Testing & Production Build

```bash
npm install
npm run dev      # Starts Vite dev server on port 3000
npm run lint     # TypeScript type checking (tsc --noEmit)
npm test         # Runs Vitest unit & component tests
npm run build    # Produces optimized dist/ production bundle
```
