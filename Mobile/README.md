# Hotel Management Mobile

Expo React Native application for authenticated customers and authorized hotel staff. The app is JavaScript/JSX only and shares the existing Express/MongoDB APIs; it does not add a booking database or a Super Admin experience.

## Architecture

```text
App.js
src/
  components/ui.js
  config/apiConfig.js
  context/AuthContext.js
  assets/hotelImages.js
  navigation/AppNavigator.js
  screens/
    AuthScreens.js
    CustomerScreens.js
    AdminScreens.js
  services/
    apiClient.js
    hotelApi.js
assets/
  fonts/        # Bundled Playfair Display, Cormorant Garamond, Plus Jakarta Sans
  images/       # Existing website hotel, suite, dining and spa photography
```

`apiClient.js` centralizes Axios, secure token storage, mobile refresh-token rotation, tenant/branch headers, and API error extraction. `AuthContext.js` resolves account type and retains the backend-provided membership and branch assignments. The root navigation has mutually exclusive authentication, customer, scope-selection, and hotel staff trees.

The mobile app reuses the website palette and typography (burgundy/champagne, ivory, Playfair Display, Cormorant Garamond and Plus Jakarta Sans). Website photography is bundled locally and remote property images from the public API are preferred, with city-aware image fallbacks for missing/broken URLs. Customer screens and tab bar are constrained to a phone-width layout in Expo Web for useful browser review.

## Setup And Run

From this directory:

```sh
npm install
```

For local development, the API URL defaults to port `5000` and is inferred from the Expo host (or the current browser host for Expo Web). To override it, create `.env` from `.env.example` and set `EXPO_PUBLIC_API_BASE_URL` to a reachable backend URL ending in `/api`. For a physical Android device, use the development computer's LAN IP or a hosted HTTPS URL, not `localhost`. Ensure the phone and computer can reach one another and the backend is listening on the network interface.

```sh
npm start
npm run android
npm run check
```

## Implemented API Workflows

- Auth: `POST /auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/verify-email`, `/auth/refresh-token`, `/auth/logout`; `GET /auth/me`.
- Customer discovery: `GET /public/hotels`, `/public/hotels/:slug`, `/public/hotels/:propertyId/room-categories`, `/public/hotels/:propertyId/availability`.
- Customer account and bookings: `GET/PUT /users/profile`; `POST /customer/bookings`; `GET /customer/bookings`, `/customer/bookings/:id`; cancellation, invoice, payment and `POST /payments` with `PAY_AT_HOTEL`.
- Staff: `GET /reports/dashboard`, bookings, arrivals/departures, rooms, guests, housekeeping tasks, maintenance requests, service orders, payments, folios, notifications; authorized frontdesk check-in/out and housekeeping/maintenance status changes.

Booking creation passes the selected category, dates, occupancy, coupon and guest details to the backend. Availability, price, discount, tax and total remain server-calculated. The website's guest booking flow is untouched and both clients use the same backend records.

## Security And Role Scope

- Customer signup is the backend's customer-only registration flow. Staff uses the existing staff login and cannot self-register here.
- `SUPER_ADMIN` is rejected as web-only. Customer accounts cannot render staff navigation, and staff cannot render customer navigation.
- Staff modules are filtered by permission codes in the authenticated membership payload. Tenant and branch IDs come only from the selected membership/assignment; backend route middleware remains the actual authorization boundary.
- Access and refresh tokens are stored with Expo SecureStore. Refresh sends the rotated refresh token in JSON with `x-client-platform: mobile`.
- Customer booking routes are the backend's authenticated customer routes and return only records scoped to the logged-in user.

## Known Gaps

- Favorites: no backend favorite endpoint exists. The Saved Hotels tab explains this and does not present device-only data as account-synced.
- Customer add-ons, meal-plan selection beyond `ROOM_ONLY`, recently viewed hotels, saved guests and notification preferences are not supported by the current customer booking/profile APIs.
- Payment integration is limited to the existing `PAY_AT_HOTEL` path; the backend currently defaults to a mock gateway for online payments.
- Staff list screens and the listed authorized actions are implemented, but branch/room allocation, booking edits, cancellation/refund, invoice PDF rendering, task assignment and complete CRUD workflows require additional screen work before production sign-off.
- There is no dashboard endpoint dedicated to today's arrivals/departures or occupancy cards; current dashboard metrics come from `/reports/dashboard` and frontdesk lists from their respective endpoints.
- Android device and physical backend integration tests need to be run with a configured API URL and seeded test accounts. The project is not represented as fully acceptance-tested.