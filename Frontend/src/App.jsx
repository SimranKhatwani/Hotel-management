import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { HotelSaaSProvider } from './context/HotelSaaSContext';
import ToastContainer from './components/common/ToastContainer';

import CustomerLayout from './components/layouts/CustomerLayout';
import AdminLayout from './components/layouts/AdminLayout';
import SuperAdminLayout from './components/layouts/SuperAdminLayout';
import SuperAdminRoutes from './modules/superadmin/routes/SuperAdminRoutes';

// Customer Pages
import HomePage from './pages/customer/HomePage';
import HotelsPage from './pages/customer/HotelsPage';
import HotelDetailsPage from './pages/customer/HotelDetailsPage';
import RoomDetailsPage from './pages/customer/RoomDetailsPage';
import BookingCheckoutPage from './pages/customer/BookingCheckoutPage';
import BookingConfirmationPage from './pages/customer/BookingConfirmationPage';
import {
  CustomerLoginPage,
  CustomerSignupPage,
  CustomerForgotPasswordPage,
  CustomerResetPasswordPage,
} from './pages/customer/CustomerAuthPages';
import CustomerAccountPage from './pages/customer/CustomerAccountPage';
import {
  AboutPage,
  ContactPage,
  DestinationsPage,
  OffersPage,
  ExperiencesPage,
  DiningPage,
  GalleryPage,
  FaqPage,
  PolicyPage,
  NotFoundPage,
} from './pages/customer/EditorialPages';

// Hotel Admin Pages
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import HotelProfilePage from './pages/admin/HotelProfilePage';
import RoomCategoriesPage from './pages/admin/RoomCategoriesPage';
import RoomsPage from './pages/admin/RoomsPage';
import InventoryCalendarPage from './pages/admin/InventoryCalendarPage';
import ReservationsPage from './pages/admin/ReservationsPage';
import FrontDeskPage from './pages/admin/FrontDeskPage';
import GuestsPage from './pages/admin/GuestsPage';
import PricingRatesPage from './pages/admin/PricingRatesPage';
import CouponsPage from './pages/admin/CouponsPage';
import PaymentsBillingPage from './pages/admin/PaymentsBillingPage';
import HousekeepingPage from './pages/admin/HousekeepingPage';
import StaffPage from './pages/admin/StaffPage';
import RestaurantPage from './pages/admin/RestaurantPage';
import ServicesAmenitiesPage from './pages/admin/ServicesAmenitiesPage';
import ReportsPage from './pages/admin/ReportsPage';
import WebsiteCmsPage from './pages/admin/WebsiteCmsPage';
import NotificationsPage from './pages/admin/NotificationsPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';

// Super Admin Pages
import SuperAdminLoginPage from './pages/superadmin/SuperAdminLoginPage';
import SuperAdminDashboardPage from './pages/superadmin/SuperAdminDashboardPage';
import TenantsPage from './pages/superadmin/TenantsPage';
import PlansPage from './pages/superadmin/PlansPage';
import SubscriptionsPage from './pages/superadmin/SubscriptionsPage';
import PlatformPaymentsPage from './pages/superadmin/PlatformPaymentsPage';
import PlatformUsersPage from './pages/superadmin/PlatformUsersPage';
import FeatureManagementPage from './pages/superadmin/FeatureManagementPage';
import SupportTicketsPage from './pages/superadmin/SupportTicketsPage';
import PlatformNotificationsPage from './pages/superadmin/PlatformNotificationsPage';
import AuditLogsPage from './pages/superadmin/AuditLogsPage';
import PlatformSettingsPage from './pages/superadmin/PlatformSettingsPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <HotelSaaSProvider>
      <BrowserRouter>
        <ScrollToTop />
        <ToastContainer />
        <Routes>
          {/* Hotel Admin Portal */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="hotel-profile" element={<HotelProfilePage />} />
            <Route path="room-categories" element={<RoomCategoriesPage />} />
            <Route path="rooms" element={<RoomsPage />} />
            <Route path="inventory" element={<InventoryCalendarPage />} />
            <Route path="reservations" element={<ReservationsPage />} />
            <Route path="front-desk" element={<FrontDeskPage />} />
            <Route path="guests" element={<GuestsPage />} />
            <Route path="pricing" element={<PricingRatesPage />} />
            <Route path="coupons" element={<CouponsPage />} />
            <Route path="payments" element={<PaymentsBillingPage />} />
            <Route path="housekeeping" element={<HousekeepingPage />} />
            <Route path="staff" element={<StaffPage />} />
            <Route path="restaurant" element={<RestaurantPage />} />
            <Route path="services" element={<ServicesAmenitiesPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="cms" element={<WebsiteCmsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

          {/* Dedicated Super Admin Portal (/sd) */}
          <Route path="/sd/*" element={<SuperAdminRoutes />} />

          {/* Super Admin Control Plane */}
          <Route path="/sa/login" element={<SuperAdminLoginPage />} />
          <Route path="/sa" element={<SuperAdminLayout />}>
            <Route index element={<SuperAdminDashboardPage />} />
            <Route path="tenants" element={<TenantsPage />} />
            <Route path="plans" element={<PlansPage />} />
            <Route path="subscriptions" element={<SubscriptionsPage />} />
            <Route path="payments" element={<PlatformPaymentsPage />} />
            <Route path="users" element={<PlatformUsersPage />} />
            <Route path="features" element={<FeatureManagementPage />} />
            <Route path="support" element={<SupportTicketsPage />} />
            <Route path="notifications" element={<PlatformNotificationsPage />} />
            <Route path="audit-logs" element={<AuditLogsPage />} />
            <Route path="settings" element={<PlatformSettingsPage />} />
          </Route>

          {/* Customer Luxury Hospitality Website & Tenant Public Microsites */}
          <Route element={<CustomerLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/hotels" element={<HotelsPage />} />
            <Route path="/hotels/:slug" element={<HotelDetailsPage />} />
            <Route path="/rooms/:hotelSlug/:categoryId" element={<RoomDetailsPage />} />
            <Route path="/booking" element={<BookingCheckoutPage />} />
            <Route path="/booking/confirmation/:bookingId" element={<BookingConfirmationPage />} />

            <Route path="/auth/login" element={<CustomerLoginPage />} />
            <Route path="/auth/signup" element={<CustomerSignupPage />} />
            <Route path="/auth/forgot-password" element={<CustomerForgotPasswordPage />} />
            <Route path="/auth/reset-password" element={<CustomerResetPasswordPage />} />
            <Route path="/account" element={<CustomerAccountPage />} />
            <Route path="/account/:section" element={<CustomerAccountPage />} />

            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/destinations" element={<DestinationsPage />} />
            <Route path="/offers" element={<OffersPage />} />
            <Route path="/experiences" element={<ExperiencesPage />} />
            <Route path="/dining" element={<DiningPage />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/privacy-policy" element={<PolicyPage type="privacy" />} />
            <Route path="/terms" element={<PolicyPage type="terms" />} />
            <Route path="/cancellation-policy" element={<PolicyPage type="cancellation" />} />

            {/* Tenant Public Microsites e.g. /royal-palace-jaipur */}
            <Route path="/:slug" element={<HotelDetailsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </HotelSaaSProvider>
  );
}
