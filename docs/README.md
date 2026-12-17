# MEDICAMP Documentation

Welcome to the documentation for **MEDICAMP — Community Medical Camp Registration Portal**.

## Contents

- [Tech Stack](TECH_STACK.md) — Frontend, styling, testing, and backend technologies used in the project.
- [Application Workflow & Architecture](APP_WORKFLOW.md) — End-to-end registration flow, bilingual support, QR pass generation, duplicate prevention, and the Admin Portal.
- [Firebase & Deployment Guide](FIREBASE_AND_DEPLOYMENT.md) — Environment configuration, Realtime Database schema, security rules, and build/test commands.

## Project Directory Structure

```text
medicamp/
├── docs/                        # Project documentation (Markdown)
├── src/
│   ├── __tests__/               # Vitest + React Testing Library suites
│   ├── assets/images/           # Local fallback hero and camp imagery
│   ├── components/              # UI components (TopBar, Hero, Form, SuccessPass, AdminPortal)
│   ├── data/defaults.ts         # Default banner and 10-department configuration
│   ├── i18n/translations.ts     # Instant Malayalam (ml) & English (en) copy dictionary
│   ├── lib/                     # Firebase init, validation, and QR pass PNG generator
│   ├── services/campService.ts  # Realtime Database reads, atomic writes, and check-in
│   └── types/medicamp.ts        # TypeScript domain models
├── database.rules.json          # Firebase Realtime Database security rules
├── firebase.json                # Firebase configuration
├── .env.example                 # Environment variable template
└── vite.config.ts               # Vite + Tailwind CSS + asset copy config
```
