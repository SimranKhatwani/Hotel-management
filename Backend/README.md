# Hotel Management SaaS — Backend

Node.js, Express 5, Mongoose, and Socket.IO backend serving the Customer Website, Tenant Admin Web, Super Admin Web (`/sd`), and Customer/Staff Mobile App.

## Core Modules (`src/`)

- **Config & Server (`config/`, `server.js`, `app.js`)**: Validated environment parsing (`env.js`), MongoDB connection (`database.js`), GridFS website media bucket (`websiteUpload.js`), Helmet, CORS, rate limiters, cookie parsing, and HTTP + Socket.IO server lifecycle.
- **Database Models (`models/`)**: Multi-tenant hospitality schemas (`Tenant`, `Property`, `User`, `TenantMembership`, `BranchAssignment`, `Role`, `Permission`, `RolePermission`, `SubscriptionPlan`, `Subscription`, `RoomCategory`, `Room`, `RateRule`, `Coupon`, `Guest`, `Booking`, `BookingRoom`, `Folio`, `FolioCharge`, `Payment`, `PaymentWebhookEvent`, `Invoice`, `HousekeepingTask`, `MaintenanceRequest`, `HotelService`, `ServiceOrder`, `TableReservation`, `WebsiteContent`, `Notification`, `AuditLog`, `RefreshToken`).
- **Middleware (`middleware/`)**: JWT authentication (`authenticate.js`), RBAC permission & role guards (`authorize.js`), tenant/branch isolation (`resolveTenant.js`, `resolveBranch.js`), subscription plan gating (`requireFeature.js`), validation (`validateRequest.js`), and error handling (`errorHandler.js`).
- **Services (`services/`)**:
  - **Booking & Availability (`booking.service.js`, `availability.service.js`)**: Transactional room allocation with optimistic lock (`bookingLockVersion`), night-by-night rate rules (`RateRule`), coupon validation, GST calculation, booking status lifecycle, and folio sync.
  - **Front Desk & Operations (`frontdesk.service.js`, `housekeeping.service.js`, `maintenance.service.js`)**: Arrivals/departures, check-in/check-out, room status transitions (`OCCUPIED` -> `CLEANING` -> `AVAILABLE`), and task notifications.
  - **Billing & Folios (`folio.service.js`, `payment.service.js`, `invoice.service.js`, `paymentAdapter.js`)**: Running folio balance computation, payments (`PAY_AT_HOTEL`, online/mock adapter, desk `CASH`), partial/full refunds, refund cancellation, and webhook idempotency via `PaymentWebhookEvent`.
  - **Governance (`tenant.service.js`, `plan.service.js`, `subscription.service.js`, `subscriptionQuota.service.js`, `staff.service.js`, `user.service.js`)**: Tenant provisioning, branch/room/staff quota limits, staff RBAC + per-user `allowedModules` permissions.
  - **CMS & Dining (`websiteContent.service.js`, `tableReservation.service.js`)**: GridFS media uploads and public/admin website content & table reservation workflows.
- **Realtime (`realtime/socket.js`)**: Authenticated Socket.IO namespaces/rooms scoped by `user:<id>`, `tenant:<id>`, and `property:<id>`.

## Scripts

```sh
npm run dev              # Start API + Socket.IO server with nodemon
npm start                # Production node server
npm run seed             # Seed permissions, roles, plans, super admin, sample data, CMS
npm run test:rbac        # Verify RBAC boundaries
npm run test:security    # Phase G security regression script
npm run test:integrity   # Phase H data integrity verification
npm run test:phaseK      # Production audit test script
```

## Environment Variables

Copy `.env.example` to `.env` and set secrets before starting:
- `MONGODB_URI` (or `MONGO_URI`), `MONGODB_DB_NAME`
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`
- `FRONTEND_URL`, `FRONTEND_URLS`, `APP_BASE_URL` (`CLIENT_URL` and `ALLOWED_ORIGINS` remain supported aliases)
- On Render, set `NODE_ENV=production`, `FRONTEND_URL=https://hotel-management-one-indol.vercel.app`, and include `http://localhost:5173` plus any extra deployed frontend origins in `FRONTEND_URLS` if local development should use the production API.
- Set `APP_BASE_URL` to the Vercel origin if password reset or verification email links are enabled. Render must also have `JWT_ACCESS_EXPIRES_IN` and `JWT_REFRESH_EXPIRES_IN` configured.
- `PAYMENT_PROVIDER`, `PAYMENT_WEBHOOK_SECRET` (`MOCK_GATEWAY` is local/test only; online charges and refunds are blocked in production until a real gateway adapter is integrated)
- `EMAIL_PROVIDER`, `SMS_PROVIDER` (`MOCK` in local dev; set to `HTTP_WEBHOOK` with provider URLs/keys in production; mock delivery is disabled there)
