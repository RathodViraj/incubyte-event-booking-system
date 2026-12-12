import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../features/auth/AuthContext';
import {
  clearAuthSession,
  saveAuthSession,
} from '../features/auth/authStorage';
import { GuestOnlyRoute, ProtectedRoute } from './ProtectedRoute';

function createJwt(role: 'user' | 'admin' | 'event_staff'): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(
    JSON.stringify({
      sub: `${role}-1`,
      email: `${role}@example.com`,
      role,
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  );
  return `${header}.${body}.sig`;
}

describe('Route guards', () => {
  afterEach(() => {
    clearAuthSession();
  });

  it('redirects unauthenticated users from protected route to /login and admin route to /admin/login', () => {
    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div>Login Page</div>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/bookings" element={<div>Bookings Page</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Bookings Page')).not.toBeInTheDocument();

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <Routes>
            <Route path="/admin/login" element={<div>Admin Login Page</div>} />
            <Route element={<ProtectedRoute requiredRole="admin" />}>
              <Route path="/admin" element={<div>Admin Studio</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Admin Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Admin Studio')).not.toBeInTheDocument();
  });

  it('allows authenticated users to access protected route', () => {
    saveAuthSession({
      token: createJwt('user'),
      user: {
        id: 'user-1',
        name: 'User',
        email: 'user@example.com',
        role: 'user',
        createdAt: '',
        updatedAt: '',
      },
    });

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div>Login Page</div>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/bookings" element={<div>Bookings Page</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Bookings Page')).toBeInTheDocument();
  });

  it('shows access restricted state for non-admin users on admin-only route', () => {
    saveAuthSession({
      token: createJwt('user'),
      user: {
        id: 'user-1',
        name: 'User',
        email: 'user@example.com',
        role: 'user',
        createdAt: '',
        updatedAt: '',
      },
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <Routes>
            <Route element={<ProtectedRoute requiredRole="admin" />}>
              <Route path="/admin" element={<div>Admin Studio</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.queryByText('Admin Studio')).not.toBeInTheDocument();
    expect(screen.getByText(/admin access required/i)).toBeInTheDocument();
  });

  it('restricts admin users from accessing user-only booking route', () => {
    saveAuthSession({
      token: createJwt('admin'),
      user: {
        id: 'admin-1',
        name: 'Admin',
        email: 'admin@example.com',
        role: 'admin',
        createdAt: '',
        updatedAt: '',
      },
    });

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <AuthProvider>
          <Routes>
            <Route element={<ProtectedRoute requiredRole="user" />}>
              <Route path="/bookings" element={<div>Bookings Page</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.queryByText('Bookings Page')).not.toBeInTheDocument();
    expect(
      screen.getByText(/standard user access required/i)
    ).toBeInTheDocument();
  });

  it('allows admin users on admin-only route', () => {
    saveAuthSession({
      token: createJwt('admin'),
      user: {
        id: 'admin-1',
        name: 'Admin',
        email: 'admin@example.com',
        role: 'admin',
        createdAt: '',
        updatedAt: '',
      },
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <Routes>
            <Route element={<ProtectedRoute requiredRole="admin" />}>
              <Route path="/admin" element={<div>Admin Studio</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Admin Studio')).toBeInTheDocument();
  });

  it('redirects already authenticated users away from GuestOnlyRoute', () => {
    saveAuthSession({
      token: createJwt('user'),
      user: {
        id: 'user-1',
        name: 'User',
        email: 'user@example.com',
        role: 'user',
        createdAt: '',
        updatedAt: '',
      },
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/events" element={<div>Events Page</div>} />
            <Route element={<GuestOnlyRoute />}>
              <Route path="/login" element={<div>Login Page</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Events Page')).toBeInTheDocument();
    expect(screen.queryByText('Login Page')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated /staff requests to /staff/login and enforces event_staff role', () => {
    render(
      <MemoryRouter initialEntries={['/staff']}>
        <AuthProvider>
          <Routes>
            <Route path="/staff/login" element={<div>Staff Login Page</div>} />
            <Route element={<ProtectedRoute requiredRole="event_staff" />}>
              <Route path="/staff" element={<div>Staff Dashboard</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Staff Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Staff Dashboard')).not.toBeInTheDocument();

    saveAuthSession({
      token: createJwt('user'),
      user: {
        id: 'user-1',
        name: 'Member',
        email: 'user@example.com',
        role: 'user',
        createdAt: '',
        updatedAt: '',
      },
    });

    render(
      <MemoryRouter initialEntries={['/staff']}>
        <AuthProvider>
          <Routes>
            <Route element={<ProtectedRoute requiredRole="event_staff" />}>
              <Route path="/staff" element={<div>Staff Dashboard</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.queryByText('Staff Dashboard')).not.toBeInTheDocument();
    expect(
      screen.getByText(/event staff access required/i)
    ).toBeInTheDocument();
  });

  it('redirects authenticated event_staff away from GuestOnlyRoute to /staff', () => {
    saveAuthSession({
      token: createJwt('event_staff'),
      user: {
        id: 'staff-1',
        name: 'Staff',
        email: 'staff@example.com',
        role: 'event_staff',
        createdAt: '',
        updatedAt: '',
      },
    });

    render(
      <MemoryRouter initialEntries={['/staff/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/staff" element={<div>Staff Dashboard</div>} />
            <Route path="/events" element={<div>Events Page</div>} />
            <Route element={<GuestOnlyRoute />}>
              <Route path="/staff/login" element={<div>Staff Login</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('Staff Dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Staff Login')).not.toBeInTheDocument();
  });
});
