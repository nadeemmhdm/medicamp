# Tech Stack

MEDICAMP is a client-rendered, mobile-first web application built with React, TypeScript, Vite, Tailwind CSS, and Firebase (Spark free-plan compatible).

## Core Frontend

| Layer | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **UI Library** | React & React DOM | `^19.0.1` | Component-based UI and state management |
| **Language** | TypeScript | `^7.0.2` | Static typing across forms, services, and database models |
| **Build Tool** | Vite | `^8.3.0` | Dev server (`--port=3000 --host=0.0.0.0`) and production bundler |
| **React Plugin** | `@vitejs/plugin-react` | `^6.1.1` | Fast Refresh and JSX compilation |
| **Styling** | Tailwind CSS + `@tailwindcss/vite` | `^4.3.3` | Utility-first responsive styling |
| **Animations** | Framer Motion | `^15.0.3` | Smooth section transitions with `useReducedMotion` support |
| **Icons** | Lucide React | `^0.546.0` | Accessible SVG iconography |

## QR Code & Utilities

| Package | Version | Purpose |
| :--- | :--- | :--- |
| `qrcode` (`@types/qrcode`) | `^1.5.4` | Client-side QR code generation and PNG pass rendering via HTML5 Canvas |
| `dotenv` | `^17.2.3` | Environment variable loading |

## Backend & Database (Firebase Spark Plan)

| Service | Package | Purpose |
| :--- | :--- | :--- |
| **Firebase Auth** | `firebase` (`^13.5.1`) | Email/password authentication strictly for Admin/Volunteer staff |
| **Firebase Realtime Database** | `firebase` (`^13.5.1`) | Live camp settings, atomic registration writes, duplicate locks, and check-in |

> Note: The app uses **Firebase Authentication** and **Firebase Realtime Database** only—no Cloud Firestore or Firebase Storage is required.

## Testing & Quality

| Tool | Version | Purpose |
| :--- | :--- | :--- |
| **Vitest** | `^5.1.2` | Unit and component test runner |
| **Testing Library** | `@testing-library/react` (`^16.3.3`), `@testing-library/jest-dom` (`^8.0.0`) | DOM interaction and accessibility assertions |
| **JSDOM** | `^31.3.0` | Browser environment simulation for tests |
| **TypeScript CLI** | `tsc --noEmit` | Project-wide type checking (`npm run lint`) |
