import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { LoginPage } from './features/auth/pages/LoginPage';
import { OperationsLoginPage } from './features/auth/pages/OperationsLoginPage';
import { RegisterPage } from './features/auth/pages/RegisterPage';
import { ThemeProvider } from './features/theme/ThemeContext';
import { AdminPage } from './pages/AdminPage';
import { BookingsPage } from './pages/BookingsPage';
import { EventsPage } from './pages/EventsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { StaffDashboardPage } from './pages/StaffDashboardPage';
import { GuestOnlyRoute, ProtectedRoute } from './routes/ProtectedRoute';

function EventsOrStaffGate() {
  const { isStaff } = useAuth();
  if (isStaff) {
    return <Navigate to="/staff" replace />;
  }
  return <EventsPage />;
}

function HomeRedirect() {
  const { isStaff } = useAuth();
  return <Navigate to={isStaff ? '/staff' : '/events'} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />

      <Route element={<GuestOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/staff/login"
          element={<OperationsLoginPage defaultPortal="event_staff" />}
        />
        <Route
          path="/admin/login"
          element={<OperationsLoginPage defaultPortal="admin" />}
        />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<AppLayout />}>
        <Route path="/events" element={<EventsOrStaffGate />} />

        <Route element={<ProtectedRoute requiredRole="user" />}>
          <Route path="/bookings" element={<BookingsPage />} />
        </Route>

        <Route element={<ProtectedRoute requiredRole="admin" />}>
          <Route path="/admin" element={<AdminPage />} />
        </Route>

        <Route element={<ProtectedRoute requiredRole="event_staff" />}>
          <Route path="/staff" element={<StaffDashboardPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
