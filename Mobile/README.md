# Hotel Management Mobile

Expo React Native application (JavaScript/JSX only) for authenticated **Customers** and authorized **Hotel Admin / Staff**, sharing the Express + MongoDB backend and Socket.IO real-time stream. Super Admin remains web-only.

## Architecture (`src/`)

- `config/apiConfig.js`: Resolves the backend from `EXPO_PUBLIC_API_URL` (with the old `EXPO_PUBLIC_API_BASE_URL` as an alias), adds `/api` exactly once, and only uses device/emulator host discovery in development builds.
- `services/`:
  - `apiClient.js`: Centralized Axios client with SecureStore (native) / `sessionStorage` (web) token storage, automatic refresh-token rotation, tenant/branch scope headers (`x-tenant-id`, `x-branch-id`), and normalized error messages.
  - `hotelApi.js`: Shared `authApi`, `hotelApi` (customer/public), and `staffApi` (admin/staff) endpoint wrappers.
  - `socketClient.js`: Authenticated Socket.IO client connecting to the backend `/socket.io` endpoint.
- `context/AuthContext.js`: Unified login (`TENANT_USER` / `CUSTOMER` auto-routing, `SUPER_ADMIN` blocked), membership & branch resolution, real-time Socket.IO event listener (`liveEventCount`), notification unread badge syncing, and disconnect polling fallback.
- `navigation/AppNavigator.js`: Isolated navigation stacks for Unauthenticated Auth, Customer Experience, Branch Scope Selection, and Admin/Staff Experience.
- `components/`:
  - `CustomerShell.js` & `AdminShell.js`: Unified drawer sidebar navigation, `Sync DB` topbar control, and RBAC + per-staff module filtering (`allowedModules`).
  - `DashboardCharts.js`: SVG **Daily Revenue Analytics** & **Occupancy Rate & Trends** charts (`react-native-svg`).
  - `ui.js`: Reusable luxury hospitality components (`Card`, `DateField` calendar picker, `Button`, `Field`, `Notice`, `HotelImage`).
- `screens/`:
  - `AuthScreens.js`: Unified login, customer registration, forgot password, reset password.
  - `CustomerScreens.js`: Suite search with room/guest counts & calendar dates, hotel/room details, authoritative checkout (coupons, meal plans, GST, multi-method payment), My Bookings, Dining Table Reservations, Notifications, Reviews, Profile, and Password Change.
  - `AdminScreens.js`, `AdminOperationsViews.js`, `AdminPropertyViews.js`, `AdminWebsiteCmsScreen.js`: Feature-Complete Admin Operations Console mirroring the Web Admin Dashboard & modules.

## Setup & Run

```sh
cp .env.example .env
npm install
npm start          # Interactive Expo CLI
npm run android    # Launch on Android emulator/device
npx expo export --platform web
```

Set `EXPO_PUBLIC_API_URL` in `.env` to your machine's LAN IP (`http://<LAN-IP>:5000/api`) when testing on a physical Android device. The EAS `preview` and `production` profiles set the deployed Render API URL at build time; rebuilding is required for an existing APK to pick up configuration changes.

## Known External Adapter Notes

- Email/SMS delivery and online payment gateways default to development mock adapters (`PAYMENT_PROVIDER=MOCK_GATEWAY`, `EMAIL_PROVIDER=MOCK`, `SMS_PROVIDER=MOCK`) in Backend `.env` until live gateway/provider credentials are configured.
