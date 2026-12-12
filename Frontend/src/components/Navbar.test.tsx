import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../features/auth/AuthContext';
import {
  clearAuthSession,
  getAuthToken,
  saveAuthSession,
} from '../features/auth/authStorage';
import { ThemeProvider } from '../features/theme/ThemeContext';
import { Navbar } from './Navbar';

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

function renderNavbar(initialPath = '/events') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <ThemeProvider>
        <AuthProvider>
          <Navbar />
          <Routes>
            <Route path="/events" element={<div>Events</div>} />
            <Route path="/staff" element={<div>Staff</div>} />
            <Route path="/login" element={<div>Login</div>} />
            <Route path="/admin/login" element={<div>Login</div>} />
            <Route path="/staff/login" element={<div>Login</div>} />
          </Routes>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('Navbar role-aware navigation', () => {
  afterEach(() => {
    clearAuthSession();
  });

  it('shows Events and auth CTAs when unauthenticated', () => {
    renderNavbar();

    expect(screen.getByRole('link', { name: /^events$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /sign up/i })).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /my bookings/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /admin studio/i })
    ).not.toBeInTheDocument();
  });

  it('shows My Bookings and hides Admin Studio for standard users', () => {
    saveAuthSession({
      token: createJwt('user'),
      user: {
        id: 'user-1',
        name: 'Standard Member',
        email: 'user@example.com',
        role: 'user',
        createdAt: '',
        updatedAt: '',
      },
    });

    renderNavbar();

    expect(
      screen.getByRole('link', { name: /my bookings/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /admin studio/i })
    ).not.toBeInTheDocument();
    expect(screen.getByText('Standard Member')).toBeInTheDocument();
  });

  it('shows Admin Studio, hides My Bookings for admin users, and logs out cleanly', async () => {
    const user = userEvent.setup();
    saveAuthSession({
      token: createJwt('admin'),
      user: {
        id: 'admin-1',
        name: 'Lead Organizer',
        email: 'admin@example.com',
        role: 'admin',
        createdAt: '',
        updatedAt: '',
      },
    });

    renderNavbar();

    expect(
      screen.getByRole('link', { name: /admin studio/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /my bookings/i })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /sign out/i }));

    expect(getAuthToken()).toBeNull();
    expect(screen.getByText('Login')).toBeInTheDocument();
  });

  it('shows Staff Check-In and hides Events, My Bookings, and Admin Studio for event_staff users', () => {
    saveAuthSession({
      token: createJwt('event_staff'),
      user: {
        id: 'staff-1',
        name: 'Gate Inspector',
        email: 'staff@example.com',
        role: 'event_staff',
        createdAt: '',
        updatedAt: '',
      },
    });

    renderNavbar('/staff');

    expect(
      screen.getByRole('link', { name: /staff check-in/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /^events$/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /my bookings/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /admin studio/i })
    ).not.toBeInTheDocument();
  });
});
