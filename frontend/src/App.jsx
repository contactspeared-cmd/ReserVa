import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { UserLayout } from './components/layout/UserLayout';
import { AdminLayout } from './components/layout/AdminLayout';
import { AdaptiveLayout } from './components/layout/AdaptiveLayout';

const page = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));

// Public
const LandingPage = page(() => import('./pages/public/LandingPage'), 'LandingPage');
const HelpPage = page(() => import('./pages/public/InfoPages'), 'HelpPage');
const TermsPage = page(() => import('./pages/public/InfoPages'), 'TermsPage');
const PrivacyPage = page(() => import('./pages/public/InfoPages'), 'PrivacyPage');
const NotFoundPage = page(() => import('./pages/public/InfoPages'), 'NotFoundPage');
const LoginPage = page(() => import('./pages/auth/LoginPage'), 'LoginPage');
const RegisterPage = page(() => import('./pages/auth/RegisterPage'), 'RegisterPage');
const ForgotPasswordPage = page(() => import('./pages/auth/ForgotPasswordPage'), 'ForgotPasswordPage');
const ResetPasswordPage = page(() => import('./pages/auth/ResetPasswordPage'), 'ResetPasswordPage');

// Drivers
const HomePage = page(() => import('./pages/user/HomePage'), 'HomePage');
const ParkingZonesPage = page(() => import('./pages/user/ParkingZonesPage'), 'ParkingZonesPage');
const ZoneDetailPage = page(() => import('./pages/user/ZoneDetailPage'), 'ZoneDetailPage');
const ReserveFlowPage = page(() => import('./pages/user/ReserveFlowPage'), 'ReserveFlowPage');
const MyReservationsPage = page(() => import('./pages/user/MyReservationsPage'), 'MyReservationsPage');
const ReservationPassPage = page(() => import('./pages/user/ReservationPassPage'), 'ReservationPassPage');
const MyVehiclesPage = page(() => import('./pages/user/MyVehiclesPage'), 'MyVehiclesPage');
const ProfilePage = page(() => import('./pages/user/ProfilePage'), 'ProfilePage');
const NotificationsPage = page(() => import('./pages/user/NotificationsPage'), 'NotificationsPage');

// Administration
const AdminDashboardPage = page(() => import('./pages/admin/AdminDashboardPage'), 'AdminDashboardPage');
const AdminZonesPage = page(() => import('./pages/admin/AdminZonesPage'), 'AdminZonesPage');
const AdminSlotsPage = page(() => import('./pages/admin/AdminSlotsPage'), 'AdminSlotsPage');
const AdminVehiclesPage = page(() => import('./pages/admin/AdminVehiclesPage'), 'AdminVehiclesPage');
const AdminReservationsPage = page(() => import('./pages/admin/AdminReservationsPage'), 'AdminReservationsPage');
const AdminUsersPage = page(() => import('./pages/admin/AdminUsersPage'), 'AdminUsersPage');
const AdminReportsPage = page(() => import('./pages/admin/AdminReportsPage'), 'AdminReportsPage');
const AdminAuditLogPage = page(() => import('./pages/admin/AdminAuditLogPage'), 'AdminAuditLogPage');
const AdminAnnouncementsPage = page(() => import('./pages/admin/AdminAnnouncementsPage'), 'AdminAnnouncementsPage');
const AdminAccessRequestsPage = page(() => import('./pages/admin/AdminAccessRequestsPage'), 'AdminAccessRequestsPage');
const AdminWaitlistPage = page(() => import('./pages/admin/AdminWaitlistPage'), 'AdminWaitlistPage');
const AdminSettingsPage = page(() => import('./pages/admin/AdminSettingsPage'), 'AdminSettingsPage');

// Staff desk
const StaffDashboardPage = page(() => import('./pages/staff/StaffDashboardPage'), 'StaffDashboardPage');
const StaffZonePage = page(() => import('./pages/staff/StaffZonePage'), 'StaffZonePage');
const StaffSlotsPage = page(() => import('./pages/staff/StaffSlotsPage'), 'StaffSlotsPage');
const StaffCheckInPage = page(() => import('./pages/staff/StaffCheckInPage'), 'StaffCheckInPage');
const StaffReservationsPage = page(() => import('./pages/staff/StaffReservationsPage'), 'StaffReservationsPage');

const DesignSystemPage = import.meta.env.DEV ? page(() => import('./pages/DesignSystemPage'), 'DesignSystemPage') : null;

function PageFallback() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '20vh 0' }} role="status" aria-label="Loading page">
      <span className="res-spinner res-spinner--lg" />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <ErrorBoundary>
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                {DesignSystemPage && (
                  <Route
                    path="/design-system"
                    element={
                      <ProtectedRoute requireAdmin>
                        <DesignSystemPage />
                      </ProtectedRoute>
                    }
                  />
                )}

                <Route
                  element={
                    <ProtectedRoute>
                      <UserLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/home" element={<HomePage />} />
                  <Route path="/zones" element={<ParkingZonesPage />} />
                  <Route path="/zones/:id" element={<ZoneDetailPage />} />
                  <Route path="/slots" element={<Navigate to="/zones" replace />} />
                  <Route path="/reserve" element={<ReserveFlowPage />} />
                  <Route path="/my-reservations" element={<MyReservationsPage />} />
                  <Route path="/my-reservations/:id" element={<ReservationPassPage />} />
                  <Route path="/vehicles" element={<MyVehiclesPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                </Route>

                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<AdminDashboardPage />} />
                  <Route path="zones" element={<AdminZonesPage />} />
                  <Route path="slots" element={<AdminSlotsPage />} />
                  <Route path="vehicles" element={<AdminVehiclesPage />} />
                  <Route path="reservations" element={<AdminReservationsPage />} />
                  <Route path="users" element={<AdminUsersPage />} />
                  <Route path="requests" element={<AdminAccessRequestsPage />} />
                  <Route path="waitlist" element={<AdminWaitlistPage />} />
                  <Route path="reports" element={<AdminReportsPage />} />
                  <Route path="audit" element={<AdminAuditLogPage />} />
                  <Route path="announcements" element={<AdminAnnouncementsPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                </Route>

                <Route
                  path="/staff"
                  element={
                    <ProtectedRoute requireStaff>
                      <AdminLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<StaffDashboardPage />} />
                  <Route path="check-in" element={<StaffCheckInPage />} />
                  <Route path="zone" element={<StaffZonePage />} />
                  <Route path="slots" element={<StaffSlotsPage />} />
                  <Route path="reservations" element={<StaffReservationsPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                </Route>

                <Route element={<AdaptiveLayout />}>
                  <Route path="/help" element={<HelpPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
