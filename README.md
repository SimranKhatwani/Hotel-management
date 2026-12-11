# Multi-Tenant Hotel Management SaaS

Full-stack multi-tenant hospitality platform built with **Node.js + Express + MongoDB (Mongoose)**, **React + Vite (JavaScript/JSX)**, **React Native / Expo (JavaScript/JSX)**, and **Socket.IO**.

## Applications

1. **Backend (`Backend/`)** — Express 5 REST API, MongoDB/Mongoose persistence, JWT + refresh-token rotation, RBAC (`TENANT_OWNER`, staff roles, custom module permissions, `CUSTOMER`, `SUPER_ADMIN`), subscription quotas, GridFS website image storage, and authenticated Socket.IO real-time sync.
2. **Web Frontend (`Frontend/`)** — Three portals in one Vite app:
   - **Customer Hotel Website** (`/`, `/hotels`, `/hotels/:slug`, `/booking`, `/account`)
   - **Tenant Admin Console** (`/admin/login`, `/admin/*`)
   - **Super Admin Governance Portal** (`/sd`, `/sd/*`)
3. **Mobile App (`Mobile/`)** — Expo React Native app for **Customers** (hotel search, booking, payments, dining reservations, notifications, profile) and **Hotel Admin / Staff** (property operations dashboard, front desk, reservations, room inventory, housekeeping, maintenance, billing, website CMS, staff permissions). Super Admin remains web-only.

## Architecture & Source of Truth

- **MongoDB** is the single source of truth across website, web admin, super admin, and mobile app.
- **Server Authority**: Room availability, overlap locking (`bookingLockVersion`), seasonal/weekend pricing (`RateRule`), coupons, GST calculation, folio balances, payment states, refund calculations, and RBAC permission checks run authoritatively on the backend.
- **Real-Time Sync**: Socket.IO connects authenticated clients to scoped `user:<id>`, `tenant:<id>`, and `property:<id>` rooms, notifying clients when bookings, rooms, housekeeping, maintenance, folios, payments, table reservations, notifications, or website CMS items change so portals re-fetch authoritative DB records cleanly (with periodic fallback polling if disconnected).

## Quick Start

1. **Backend** (`http://localhost:5000`):
   ```sh
   cd Backend
   cp .env.example .env
   npm install
   npm run seed
   npm run dev
   ```
2. **Web Frontend** (`http://localhost:5173`):
   ```sh
   cd Frontend
   cp .env.example .env
   npm install
   npm run dev
   ```
3. **Mobile App (Expo)**:
   ```sh
   cd Mobile
   cp .env.example .env
   npm install
   npm start
   ```

See `Backend/README.md`, `Frontend/README.md`, and `Mobile/README.md` for detailed configuration, API modules, and security rules.
