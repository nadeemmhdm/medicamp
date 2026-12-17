# Application Workflow & Architecture

## 1. Bilingual Experience (`ml` / `en`)

- All user-facing copy, validation errors, department names, and QR pass labels live in `src/i18n/translations.ts`.
- Users can toggle between **Malayalam (`ml`)** and **English (`en`)** instantaneously via the top navigation bar (`src/components/TopBar.tsx`) without losing form state or reloading the page.

## 2. Public Camp Overview & Hero Banner

- `src/components/CampHeroBanner.tsx` reads live camp details (title, subtitle, date, venue, hours, CTA, visibility, and image URL) from `/campSettings/banner` in Firebase Realtime Database, falling back to `DEFAULT_BANNER_CONFIG` (`src/data/defaults.ts`) and local assets if offline or unconfigured.

## 3. Two-Section Registration Form (`src/components/RegistrationForm.tsx`)

Public attendees register **without signing in**.

### Section 1 — Personal Details
- **Full Name** (required, minimum 2 characters)
- **Age** (required, integer `1–120`)
- **Gender** (required: Female, Male, Other, Prefer not to say)
- **Mobile Number** (required, normalized and validated for 10-digit Indian numbers starting with `6–9`)
- **Place / Ward / Panchayath** (required, minimum 2 characters)
- **Email Address** (optional, validated if provided)
- **Emergency Contact** (optional)

### Section 2 — Medical Details
- **Blood Group** (required, always visible regardless of blood donation willingness; includes `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`, and `Not sure / Unknown`)
- **Blood Donation Willingness** (required, directly below Blood Group: `Yes`, `No`, `Maybe Later`)
- **Existing Medical Conditions / Allergies** (required `Yes`/`No`; if `Yes`, reveals a condition checklist and optional medication/symptom notes)
- **Doctor Departments** (10 configurable clinics; must select between **1** and **2** active departments)
- **Privacy Consent** (required checkbox)

## 4. Validation, Duplicate Protection & Atomic Submission

1. **Client Validation (`src/lib/validation.ts`)**: `validateRegistrationForm` validates all required fields, mobile/email formats, conditional medical details, and department limits.
2. **Idempotency & Duplicate Prevention (`src/services/campService.ts`)**:
   - Computes a deterministic SHA-256 `dedupeKey` from normalized mobile number, normalized name, and `VITE_CAMP_EDITION_CODE`.
   - Uses `sessionStorage` to prevent accidental double-submissions in the same browser session.
   - Performs an atomic multi-path `update()` to Firebase Realtime Database writing simultaneously to:
     - `/registrations/{regKey}`
     - `/registrationLocks/{dedupeKey}` (server rules reject duplicates)
     - `/qrIndex/{qrToken}`

## 5. Confirmation & Local QR Pass (`src/components/RegistrationSuccessPass.tsx`)

- Generates a sequential Registration ID (`MC-YYYY-NNNNN`) and a cryptographic QR token (`MCQR-...`).
- Displays the confirmation message in the active language (English users see only the English confirmation message; Malayalam users see Malayalam with English).
- Renders a downloadable PNG QR Pass (`src/lib/qrPass.ts`) and supports copying the Registration ID or sharing via the Web Share API with PNG download fallback.

## 6. Authorized Admin & Volunteer Portal (`#admin`)

Accessible via the `#admin` route (`src/components/AdminPortal.tsx`):
- **Authentication**: Email/password login via Firebase Auth, verified against `/admins/{uid}` in Realtime Database.
- **Registrations Table**: Live list of registrations with search, department filter, **Blood Group** and **Blood Donor** columns, one-click **Check-in**, and **CSV export**.
- **QR / ID Check-in**: Quick lookup and check-in by Registration ID or scanned QR token.
- **Banner & Department Managers**: Live editing of hero banner settings and the 10 clinic departments.
