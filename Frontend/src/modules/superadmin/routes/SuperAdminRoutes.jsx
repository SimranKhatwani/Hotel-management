import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { SuperAdminAuthProvider } from '../context/SuperAdminAuthContext';
import SuperAdminGuard from './SuperAdminGuard';
import SuperAdminLayout from '../layouts/SuperAdminLayout';
import SuperAdminLoginPage from '../pages/SuperAdminLoginPage';
import SuperAdminDashboardPage from '../pages/SuperAdminDashboardPage';
import TenantsPage from '../pages/TenantsPage';
import TenantDetailsPage from '../pages/TenantDetailsPage';
import UsersPage from '../pages/UsersPage';
import PlansPage from '../pages/PlansPage';
import SubscriptionsPage from '../pages/SubscriptionsPage';
import ReportsPage from '../pages/ReportsPage';
import SettingsPage from '../pages/SettingsPage';

export default function SuperAdminRoutes() {
  return (
    <SuperAdminAuthProvider>
      <Routes>
        <Route index element={<SuperAdminLoginPage />} />
        <Route element={<SuperAdminGuard />}>
          <Route element={<SuperAdminLayout />}>
            <Route path="dashboard" element={<SuperAdminDashboardPage />} />
            <Route path="tenants" element={<TenantsPage />} />
            <Route path="tenants/:id" element={<TenantDetailsPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="plans" element={<PlansPage />} />
            <Route path="subscriptions" element={<SubscriptionsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/sd" replace />} />
      </Routes>
    </SuperAdminAuthProvider>
  );
}
