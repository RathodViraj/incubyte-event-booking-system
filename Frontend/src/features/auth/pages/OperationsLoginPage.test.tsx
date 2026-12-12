import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '../../../api/authApi';
import { ApiClientError } from '../../../api/client';
import { ThemeProvider } from '../../theme/ThemeContext';
import { AuthProvider } from '../AuthContext';
import { clearAuthSession, getAuthToken } from '../authStorage';
import { OperationsLoginPage } from './OperationsLoginPage';

function createJwt(role: 'admin' | 'event_staff'): string {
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

function renderOperationsLogin(
  initialEntry: string = '/staff/login',
  defaultPortal: 'event_staff' | 'admin' = 'event_staff'
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ThemeProvider>
        <AuthProvider>
          <Routes>
            <Route
              path="/staff/login"
              element={<OperationsLoginPage defaultPortal={defaultPortal} />}
            />
            <Route
              path="/admin/login"
              element={<OperationsLoginPage defaultPortal="admin" />}
            />
            <Route path="/staff" element={<div>Staff Scanner Dashboard</div>} />
            <Route path="/admin" element={<div>Admin Studio Page</div>} />
            <Route path="/login" element={<div>Member Login</div>} />
          </Routes>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('OperationsLoginPage (Staff & Admin dedicated login page)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearAuthSession();
  });

  afterEach(() => {
    clearAuthSession();
  });

  it('defaults to Event Staff login on /staff/login, calls authApi.staffLogin, and navigates to /staff', async () => {
    const user = userEvent.setup();
    const staffToken = createJwt('event_staff');
    const staffLoginSpy = vi.spyOn(authApi, 'staffLogin').mockResolvedValue({
      token: staffToken,
      user: {
        id: 'staff-1',
        name: 'Gate Staff',
        email: 'staff@example.com',
        role: 'event_staff',
        createdAt: '',
        updatedAt: '',
      },
    });
    const adminLoginSpy = vi.spyOn(authApi, 'adminLogin');

    renderOperationsLogin('/staff/login', 'event_staff');

    await user.type(
      screen.getByLabelText(/email address/i),
      'staff@example.com'
    );
    await user.type(screen.getByLabelText(/^password$/i), 'StaffPass123!');
    await user.click(
      screen.getByRole('button', { name: /verify & enter staff portal/i })
    );

    await waitFor(() => {
      expect(screen.getByText('Staff Scanner Dashboard')).toBeInTheDocument();
    });
    expect(staffLoginSpy).toHaveBeenCalledWith({
      email: 'staff@example.com',
      password: 'StaffPass123!',
    });
    expect(adminLoginSpy).not.toHaveBeenCalled();
    expect(getAuthToken()).toBe(staffToken);
  });

  it('defaults to Admin login on /admin/login, calls authApi.adminLogin, and navigates to /admin', async () => {
    const user = userEvent.setup();
    const adminToken = createJwt('admin');
    const adminLoginSpy = vi.spyOn(authApi, 'adminLogin').mockResolvedValue({
      token: adminToken,
      user: {
        id: 'admin-1',
        name: 'Lead Organizer',
        email: 'admin@example.com',
        role: 'admin',
        createdAt: '',
        updatedAt: '',
      },
    });

    renderOperationsLogin('/admin/login', 'admin');

    await user.type(
      screen.getByLabelText(/email address/i),
      'admin@example.com'
    );
    await user.type(screen.getByLabelText(/^password$/i), 'AdminPass123!');
    await user.click(
      screen.getByRole('button', { name: /verify & enter admin/i })
    );

    await waitFor(() => {
      expect(screen.getByText('Admin Studio Page')).toBeInTheDocument();
    });
    expect(adminLoginSpy).toHaveBeenCalledWith({
      email: 'admin@example.com',
      password: 'AdminPass123!',
    });
    expect(getAuthToken()).toBe(adminToken);
  });

  it('switches between Event Staff and Admin portals and displays server rejection errors', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'staffLogin').mockRejectedValue(
      new ApiClientError('Event staff access required', 403, 20011)
    );

    renderOperationsLogin('/admin/login', 'admin');

    await user.click(
      screen.getByRole('button', { name: /event staff sign in/i })
    );
    await user.type(
      screen.getByLabelText(/email address/i),
      'member@example.com'
    );
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.click(
      screen.getByRole('button', { name: /verify & enter staff portal/i })
    );

    expect(
      await screen.findByText(/event staff access required/i)
    ).toBeInTheDocument();
    expect(getAuthToken()).toBeNull();
  });
});
