# Hotel Management SaaS — Web Frontend

React 19 + Vite (JavaScript/JSX) web frontend containing the Customer Booking Website, Tenant Admin Operations Console, and Super Admin Governance Portal (`/sd`).

## Structure (`src/`)

- `App.jsx`: Route configuration separating Public Customer routes, Tenant Admin (`/admin/*`), and Super Admin (`/sd/*`).
- `context/HotelSaaSContext.jsx`: Database-backed application state, customer/admin authentication, Socket.IO real-time synchronization, and API mutation wrappers.
- `services/`:
  - `apiClients.js`: Axios instances (`publicClient`, `customerClient`, `adminClient`) with token attachment and refresh rotation.
  - `hotelBackendApi.js`: Standardized REST calls to the Express backend.
  - `mappers.js`: Normalizes backend MongoDB documents into frontend view models.
  - `socketClient.js`: Authenticated Socket.IO client wrapper.
- `modules/superadmin/`: Isolated Super Admin portal (`/sd`, `/sd/dashboard`, `/sd/tenants`, `/sd/tenants/:id`, `/sd/users`, `/sd/plans`, `/sd/subscriptions`, `/sd/reports`, `/sd/settings`) with independent `SuperAdminAuthContext` and `SuperAdminGuard`.
- `pages/customer/`: Public collection landing, hotel details, room search & availability, checkout checkout with coupons/GST, customer login/account portal, dining table reservations.
- `pages/admin/`: Executive Operations Dashboard, Front Desk, Reservations, Room Inventory calendar, Room Categories, Rooms, Rates, Coupons, Guests, Payments & Billing, Housekeeping, Staff & Module Permissions, Restaurant & Dining, Guest Services, Website Management (GridFS), Reports, Notifications, Settings.

## Running Locally

```sh
cp .env.example .env
npm install
npm run dev      # Starts Vite dev server on http://localhost:5173 (proxies /api & /socket.io to 127.0.0.1:5000)
npm run build    # Builds production dist bundle
```

## Production API

The production build uses `VITE_API_URL` as the backend base URL. If only the Render
origin is supplied, the client appends `/api` automatically.
`Frontend/.env.production` targets the deployed Render API; configure the same variable
in Vercel's project environment for Production and rebuild after changing it. The
legacy `VITE_API_BASE_URL` variable remains supported. `vercel.json` rewrites direct
hotel-slug URLs to the SPA entry point so refreshes do not return Vercel's 404 page.
