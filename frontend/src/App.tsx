import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';

// Layouts
import { UserLayout } from './components/layout/UserLayout';
import { AdminLayout } from './components/layout/AdminLayout';

// Auth Pages
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';

// User Pages
import { ParkingZonesPage } from './pages/user/ParkingZonesPage';
import { SlotBrowserPage } from './pages/user/SlotBrowserPage';
import { ReserveFlowPage } from './pages/user/ReserveFlowPage';
import { MyReservationsPage } from './pages/user/MyReservationsPage';
import { MyVehiclesPage } from './pages/user/MyVehiclesPage';
import { ProfilePage } from './pages/user/ProfilePage';

// Admin Pages
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminZonesPage } from './pages/admin/AdminZonesPage';
import { AdminSlotsPage } from './pages/admin/AdminSlotsPage';
import { AdminVehiclesPage } from './pages/admin/AdminVehiclesPage';
import { AdminReservationsPage } from './pages/admin/AdminReservationsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';

// Design System Living Preview
import { DesignSystemPage } from './pages/DesignSystemPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Authentication */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/design-system" element={<DesignSystemPage />} />

          {/* User Side (Students & Staff) */}
          <Route
            element={
              <ProtectedRoute>
                <UserLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/zones" element={<ParkingZonesPage />} />
            <Route path="/slots" element={<SlotBrowserPage />} />
            <Route path="/reserve" element={<ReserveFlowPage />} />
            <Route path="/my-reservations" element={<MyReservationsPage />} />
            <Route path="/vehicles" element={<MyVehiclesPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>

          {/* Administrator Side */}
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
          </Route>

          {/* Default Redirection */}
          <Route path="/" element={<Navigate to="/zones" replace />} />
          <Route path="*" element={<Navigate to="/zones" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
