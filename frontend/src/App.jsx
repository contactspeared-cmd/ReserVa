import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { ErrorBoundary } from './components/common/ErrorBoundary';


import { UserLayout } from './components/layout/UserLayout';
import { AdminLayout } from './components/layout/AdminLayout';


import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';


import { ParkingZonesPage } from './pages/user/ParkingZonesPage';
import { SlotBrowserPage } from './pages/user/SlotBrowserPage';
import { ReserveFlowPage } from './pages/user/ReserveFlowPage';
import { MyReservationsPage } from './pages/user/MyReservationsPage';
import { MyVehiclesPage } from './pages/user/MyVehiclesPage';
import { ProfilePage } from './pages/user/ProfilePage';


import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminZonesPage } from './pages/admin/AdminZonesPage';
import { AdminSlotsPage } from './pages/admin/AdminSlotsPage';
import { AdminVehiclesPage } from './pages/admin/AdminVehiclesPage';
import { AdminReservationsPage } from './pages/admin/AdminReservationsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';


import { StaffDashboardPage } from './pages/staff/StaffDashboardPage';
import { StaffZonePage } from './pages/staff/StaffZonePage';
import { StaffSlotsPage } from './pages/staff/StaffSlotsPage';
import { StaffReservationsPage } from './pages/staff/StaffReservationsPage';


import { DesignSystemPage } from './pages/DesignSystemPage';

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
      <BrowserRouter>
        <ErrorBoundary>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            {import.meta.env.DEV && (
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
            <Route path="/home" element={<Navigate to="/zones" replace />} />
            <Route path="/zones" element={<ParkingZonesPage />} />
            <Route path="/slots" element={<SlotBrowserPage />} />
            <Route path="/reserve" element={<ReserveFlowPage />} />
            <Route path="/my-reservations" element={<MyReservationsPage />} />
            <Route path="/vehicles" element={<MyVehiclesPage />} />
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
            <Route path="zone" element={<StaffZonePage />} />
            <Route path="slots" element={<StaffSlotsPage />} />
            <Route path="reservations" element={<StaffReservationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          
          <Route path="/" element={<Navigate to="/zones" replace />} />
          <Route path="*" element={<Navigate to="/zones" replace />} />
          </Routes>
        </ErrorBoundary>
      </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
