import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '../../api/authApi';
import { AuthProvider, useAuth } from './AuthContext';
import {
  clearAuthSession,
  getAuthToken,
  getRefreshToken,
  saveAuthSession,
} from './authStorage';
import type { User } from '../../types/api';

function createJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload));
  return `${header}.${body}.sig`;
}

const sampleUser: User = {
  id: 'u-1',
  name: 'Grace Hopper',
  email: 'grace@example.com',
  role: 'user',
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};

function AuthProbe() {
  const {
    user,
    isAuthenticated,
    isAdmin,
    isStaff,
    login,
    adminLogin,
    staffLogin,
    register,
    logout,
  } = useAuth();
  return (
    <div>
      <span data-testid="auth-status">
        {isAuthenticated ? 'authenticated' : 'guest'}
      </span>
      <span data-testid="auth-role">
        {isAdmin ? 'admin' : isStaff ? 'event_staff' : 'standard'}
      </span>
      <span data-testid="auth-user">{user?.email ?? 'none'}</span>
      <button
        type="button"
        onClick={() =>
          void login({ email: 'grace@example.com', password: 'password123' })
        }
      >
        Do Login
      </button>
      <button
        type="button"
        onClick={() =>
          void adminLogin({
            email: 'admin@example.com',
            password: 'password123',
          })
        }
      >
        Do Admin Login
      </button>
      <button
        type="button"
        onClick={() =>
          void staffLogin({
            email: 'staff@example.com',
            password: 'password123',
          })
        }
      >
        Do Staff Login
      </button>
      <button
        type="button"
        onClick={() =>
          void register({
            name: 'Grace Hopper',
            email: 'grace@example.com',
            password: 'password123',
          })
        }
      >
        Do Register
      </button>
      <button type="button" onClick={logout}>
        Do Logout
      </button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearAuthSession();
  });

  afterEach(() => {
    clearAuthSession();
  });

  it('hydrates authenticated session from cookie on mount (page refresh)', () => {
    const token = createJwt({
      sub: 'admin-1',
      email: 'admin@example.com',
      role: 'admin',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    saveAuthSession({
      token,
      user: {
        ...sampleUser,
        id: 'admin-1',
        email: 'admin@example.com',
        role: 'admin',
      },
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    expect(screen.getByTestId('auth-status')).toHaveTextContent(
      'authenticated'
    );
    expect(screen.getByTestId('auth-role')).toHaveTextContent('admin');
    expect(screen.getByTestId('auth-user')).toHaveTextContent(
      'admin@example.com'
    );
  });

  it('persists JWT in cookie on login and clears it on logout', async () => {
    const user = userEvent.setup();
    const token = createJwt({
      sub: sampleUser.id,
      email: sampleUser.email,
      role: sampleUser.role,
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    vi.spyOn(authApi, 'login').mockResolvedValue({
      user: sampleUser,
      token,
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    expect(screen.getByTestId('auth-status')).toHaveTextContent('guest');

    await user.click(screen.getByRole('button', { name: /do login/i }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent(
        'authenticated'
      );
    });
    expect(getAuthToken()).toBe(token);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);

    await user.click(screen.getByRole('button', { name: /do logout/i }));

    expect(screen.getByTestId('auth-status')).toHaveTextContent('guest');
    expect(getAuthToken()).toBeNull();
  });

  it('registers user and automatically signs in to store JWT cookie', async () => {
    const user = userEvent.setup();
    const token = createJwt({
      sub: sampleUser.id,
      email: sampleUser.email,
      role: sampleUser.role,
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    const registerSpy = vi
      .spyOn(authApi, 'register')
      .mockResolvedValue({ user: sampleUser });
    const loginSpy = vi
      .spyOn(authApi, 'login')
      .mockResolvedValue({ user: sampleUser, token });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await user.click(screen.getByRole('button', { name: /do register/i }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent(
        'authenticated'
      );
    });
    expect(registerSpy).toHaveBeenCalledWith({
      name: 'Grace Hopper',
      email: 'grace@example.com',
      password: 'password123',
    });
    expect(loginSpy).toHaveBeenCalledWith({
      email: 'grace@example.com',
      password: 'password123',
    });
    expect(getAuthToken()).toBe(token);
  });

  it('calls authApi.adminLogin and stores admin JWT cookie on adminLogin', async () => {
    const user = userEvent.setup();
    const adminToken = createJwt({
      sub: 'admin-1',
      email: 'admin@example.com',
      role: 'admin',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const adminUser: User = {
      ...sampleUser,
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    };

    const adminLoginSpy = vi
      .spyOn(authApi, 'adminLogin')
      .mockResolvedValue({ user: adminUser, token: adminToken });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await user.click(screen.getByRole('button', { name: /do admin login/i }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-role')).toHaveTextContent('admin');
    });
    expect(adminLoginSpy).toHaveBeenCalledWith({
      email: 'admin@example.com',
      password: 'password123',
    });
    expect(getAuthToken()).toBe(adminToken);
  });

  it('calls authApi.staffLogin and stores event_staff JWT cookie on staffLogin', async () => {
    const user = userEvent.setup();
    const staffToken = createJwt({
      sub: 'staff-1',
      email: 'staff@example.com',
      role: 'event_staff',
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const staffUser: User = {
      ...sampleUser,
      id: 'staff-1',
      name: 'Gate Staff',
      email: 'staff@example.com',
      role: 'event_staff',
    };

    const staffLoginSpy = vi
      .spyOn(authApi, 'staffLogin')
      .mockResolvedValue({ user: staffUser, token: staffToken });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await user.click(screen.getByRole('button', { name: /do staff login/i }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-role')).toHaveTextContent('event_staff');
    });
    expect(staffLoginSpy).toHaveBeenCalledWith({
      email: 'staff@example.com',
      password: 'password123',
    });
    expect(getAuthToken()).toBe(staffToken);
  });

  it('stores 7d refreshToken on login, calls logout endpoint to blacklist tokens on logout, and restores session when access token expired', async () => {
    const user = userEvent.setup();
    const accessToken = createJwt({
      sub: sampleUser.id,
      email: sampleUser.email,
      role: sampleUser.role,
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const refreshToken = createJwt({
      sub: sampleUser.id,
      email: sampleUser.email,
      role: sampleUser.role,
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
    });

    vi.spyOn(authApi, 'login').mockResolvedValue({
      user: sampleUser,
      token: accessToken,
      refreshToken,
    });
    const logoutSpy = vi
      .spyOn(authApi, 'logout')
      .mockResolvedValue({ message: 'Logged out successfully' });

    const { unmount } = render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await user.click(screen.getByRole('button', { name: /do login/i }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent(
        'authenticated'
      );
    });
    expect(getRefreshToken()).toBe(refreshToken);

    await user.click(screen.getByRole('button', { name: /do logout/i }));

    await waitFor(() => {
      expect(logoutSpy).toHaveBeenCalledWith({ refreshToken });
    });
    expect(getAuthToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();

    unmount();

    // If access token expired while refresh token cookie is still valid, mount silently refreshes
    const expiredAccess = createJwt({
      sub: sampleUser.id,
      email: sampleUser.email,
      role: sampleUser.role,
      exp: Math.floor(Date.now() / 1000) - 60,
    });
    const rotatedAccess = createJwt({
      sub: sampleUser.id,
      email: sampleUser.email,
      role: sampleUser.role,
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const rotatedRefresh = createJwt({
      sub: sampleUser.id,
      email: sampleUser.email,
      role: sampleUser.role,
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
    });
    saveAuthSession({
      token: expiredAccess,
      refreshToken,
      user: sampleUser,
    });
    const refreshSpy = vi.spyOn(authApi, 'refresh').mockResolvedValue({
      user: sampleUser,
      token: rotatedAccess,
      refreshToken: rotatedRefresh,
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(refreshSpy).toHaveBeenCalledWith({ refreshToken });
    });
    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent(
        'authenticated'
      );
    });
    expect(getAuthToken()).toBe(rotatedAccess);
    expect(getRefreshToken()).toBe(rotatedRefresh);
  });
});
