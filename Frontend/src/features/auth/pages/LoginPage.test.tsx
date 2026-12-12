import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '../../../api/authApi';
import { ApiClientError } from '../../../api/client';
import { ThemeProvider } from '../../theme/ThemeContext';
import { AuthProvider } from '../AuthContext';
import { clearAuthSession, getAuthToken } from '../authStorage';
import { LoginPage } from './LoginPage';

function createJwt(role: 'user' | 'admin' = 'user'): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(
    JSON.stringify({
      sub: 'user-42',
      email: 'alex@example.com',
      role,
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  );
  return `${header}.${body}.sig`;
}

function renderLogin(
  initialEntry: string | { pathname: string; state?: unknown } = '/login'
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ThemeProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/staff/login" element={<div>Operations Login</div>} />
            <Route path="/events" element={<div>Events Dashboard</div>} />
            <Route path="/bookings" element={<div>Bookings Dashboard</div>} />
          </Routes>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearAuthSession();
  });

  afterEach(() => {
    clearAuthSession();
  });

  it('validates email and password before calling login API', async () => {
    const user = userEvent.setup();
    const loginSpy = vi.spyOn(authApi, 'login');
    renderLogin();

    await user.click(screen.getByRole('button', { name: /verify & enter/i }));

    expect(
      await screen.findByText(/please enter a valid email address/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(loginSpy).not.toHaveBeenCalled();
  });

  it('logs in user, persists JWT cookie, and navigates to /events', async () => {
    const user = userEvent.setup();
    const token = createJwt('user');
    vi.spyOn(authApi, 'login').mockResolvedValue({
      token,
      user: {
        id: 'user-42',
        name: 'Alex Rivera',
        email: 'alex@example.com',
        role: 'user',
        createdAt: '',
        updatedAt: '',
      },
    });

    renderLogin();

    await user.type(
      screen.getByLabelText(/email address/i),
      'alex@example.com'
    );
    await user.type(screen.getByLabelText(/^password$/i), 'supersecret1');
    await user.click(screen.getByRole('button', { name: /verify & enter/i }));

    await waitFor(() => {
      expect(screen.getByText('Events Dashboard')).toBeInTheDocument();
    });
    expect(getAuthToken()).toBe(token);
  });

  it('displays server error message when credentials are rejected', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'login').mockRejectedValue(
      new ApiClientError('Invalid email or password', 401, 20010)
    );

    renderLogin();

    await user.type(
      screen.getByLabelText(/email address/i),
      'alex@example.com'
    );
    await user.type(screen.getByLabelText(/^password$/i), 'wrongpassword');
    await user.click(screen.getByRole('button', { name: /verify & enter/i }));

    expect(
      await screen.findByText(/invalid email or password/i)
    ).toBeInTheDocument();
    expect(getAuthToken()).toBeNull();
  });

  it('prevents duplicate submissions while login request is pending', async () => {
    const user = userEvent.setup();
    let resolveLogin!: (
      value: Awaited<ReturnType<typeof authApi.login>>
    ) => void;
    const pendingPromise = new Promise<
      Awaited<ReturnType<typeof authApi.login>>
    >((resolve) => {
      resolveLogin = resolve;
    });
    const loginSpy = vi.spyOn(authApi, 'login').mockReturnValue(pendingPromise);

    renderLogin();

    await user.type(
      screen.getByLabelText(/email address/i),
      'alex@example.com'
    );
    await user.type(screen.getByLabelText(/^password$/i), 'supersecret1');

    const submitButton = screen.getByRole('button', {
      name: /verify & enter/i,
    });
    await user.click(submitButton);
    await user.click(submitButton);

    expect(loginSpy).toHaveBeenCalledTimes(1);
    expect(submitButton).toBeDisabled();

    resolveLogin({
      token: createJwt('user'),
      user: {
        id: 'user-42',
        name: 'Alex Rivera',
        email: 'alex@example.com',
        role: 'user',
        createdAt: '',
        updatedAt: '',
      },
    });

    await waitFor(() => {
      expect(screen.getByText('Events Dashboard')).toBeInTheDocument();
    });
  });

  it('toggles password visibility', async () => {
    const user = userEvent.setup();
    renderLogin();

    const passwordInput = screen.getByLabelText(/^password$/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: /hide password/i }));
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('renders only standard member login without admin portal switcher and links to operations portal', () => {
    renderLogin();

    expect(
      screen.queryByRole('button', { name: /admin sign in/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /member sign in/i })
    ).not.toBeInTheDocument();

    const opsLink = screen.getByRole('link', {
      name: /staff & admin portal/i,
    });
    expect(opsLink).toHaveAttribute('href', '/staff/login');
  });
});
