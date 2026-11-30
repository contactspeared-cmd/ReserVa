import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ParkingProvider } from './components/ParkingContext';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';

// Layouts
import Layout from './components/Layout';
import StudentLayout from './components/StudentLayout';

// Public & Auth Pages
import Login from './pages/auth/Login';
import Signup from './pages/auth/Signup';
import ForgotPassword from './pages/auth/ForgotPassword';
import Landing from './pages/Landing';

// Student / User Pages
import SlotsPage from './pages/SlotsPage';
import ReservationsPage from './pages/ReservationsPage';
import VehiclesPage from './pages/VehiclesPage';
import FindParking from './pages/FindParking';
import Profile from './pages/Profile';
import MyReservations from './pages/MyReservations';

// Admin Pages (Teammate Elaine components)
import Dashboard from './pages/Dashboard';
import Reservations from './pages/Reservations';
import Zones from './pages/Zones';
import Slots from './pages/Slots';
import Reports from './pages/Reports';
import AdminDisputes from './pages/AdminDisputes';

// Disputes Page (User)
import DisputesPage from './pages/DisputesPage';

// Vehicle Management Pages (Teammate Ikarii03 components)
import AdminVehicleVerification from './pages/vehicles/AdminVehicleVerification';
import ParkwiseMyVehicles from './pages/vehicles/ParkwiseMyVehicles';
import AddVehicle from './pages/vehicles/AddVehicle';

export default function App() {
  return (
    <AuthProvider>
      <ParkingProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Auth Routes: logged-in users redirected to their home */}
            <Route element={<PublicOnlyRoute />}>
              <Route path="/" element={<Login />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Signup />} />
              <Route path="/signup" element={<Signup />} />
            </Route>

            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/landing" element={<Landing />} />

            {/* Protected User Portal Routes: only role 'user' allowed; admins redirected to /admin/dashboard */}
            <Route element={<ProtectedRoute requiredRole="user" />}>
              <Route element={<StudentLayout />}>
                <Route path="/slots" element={<SlotsPage />} />
                <Route path="/vehicles" element={<VehiclesPage />} />
                <Route path="/reservations" element={<ReservationsPage />} />
                <Route path="/disputes" element={<DisputesPage />} />

                {/* Additional student views preserved from teammates / scaffolding */}
                <Route path="/find-parking" element={<FindParking />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/my-reservations" element={<MyReservations />} />
              </Route>

              {/* Parkwise Vehicle Management Routes */}
              <Route path="/my-vehicles" element={<ParkwiseMyVehicles />} />
              <Route path="/vehicles/add" element={<AddVehicle />} />
              <Route path="/add-vehicle" element={<AddVehicle />} />
            </Route>

            {/* Protected Admin Backoffice Routes: users redirected to /slots */}
            <Route element={<ProtectedRoute requiredRole="admin" />}>
              <Route element={<Layout />}>
                <Route path="/admin" element={<Dashboard />} />
                <Route path="/admin/dashboard" element={<Dashboard />} />
                <Route path="/admin/reports" element={<Reports />} />
                <Route path="/admin/reservations" element={<Reservations />} />
                <Route path="/admin/zones" element={<Zones />} />
                <Route path="/admin/slots" element={<Slots />} />
                <Route path="/admin/vehicles" element={<AdminVehicleVerification />} />
                <Route path="/admin/vehicle-verification" element={<AdminVehicleVerification />} />
                <Route path="/admin/disputes" element={<AdminDisputes />} />

                {/* Direct fallback routes */}
                <Route path="/dashboard" element={<Navigate to="/admin" replace />} />
                <Route path="/zones" element={<Navigate to="/admin/zones" replace />} />
              </Route>
            </Route>

            {/* 404 Not Found Page */}
            <Route
              path="*"
              element={
                <div style={{ textAlign: 'center', padding: '60px 20px', fontFamily: 'Inter, sans-serif' }}>
                  <h1 style={{ fontSize: '3rem', margin: '0 0 10px 0', color: 'var(--primary, #b91c1c)' }}>404</h1>
                  <p style={{ color: '#64748b', marginBottom: '24px' }}>Page not found.</p>
                  <a
                    href="/"
                    style={{
                      background: 'var(--primary, #b91c1c)',
                      color: '#fff',
                      padding: '10px 20px',
                      borderRadius: '8px',
                      textDecoration: 'none',
                      fontWeight: 600
                    }}
                  >
                    Return to Home
                  </a>
                </div>
              }
            />
          </Routes>
        </BrowserRouter>
      </ParkingProvider>
    </AuthProvider>
  );
}
