import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '../../../api/authApi';
import { ApiClientError } from '../../../api/client';
import { ThemeProvider } from '../../theme/ThemeContext';
import { AuthProvider } from '../AuthContext';
import { clearAuthSession, getAuthToken } from '../authStorage';
import { RegisterPage } from './RegisterPage';

function createJwt(): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(
    JSON.stringify({
      sub: 'user-99',
      email: 'maya@example.com',
      role: 'user',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  );
  return `${header}.${body}.sig`;
}

function renderRegister() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <ThemeProvider>
        <AuthProvider>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/events" element={<div>Events Dashboard</div>} />
          </Routes>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearAuthSession();
  });

  afterEach(() => {
    clearAuthSession();
  });

  it('updates the live left-side ticket pass preview as the user types', async () => {
    const user = userEvent.setup();
    renderRegister();

    await user.type(screen.getByLabelText(/full name/i), 'Maya Lin');
    await user.type(
      screen.getByLabelText(/email address/i),
      'maya@example.com'
    );

    expect(screen.getByTestId('live-pass-holder')).toHaveTextContent(
      'Maya Lin'
    );
    expect(screen.getByTestId('live-pass-email')).toHaveTextContent(
      'maya@example.com'
    );
  });

  it('validates required name, valid email, and 8+ character password', async () => {
    const user = userEvent.setup();
    const registerSpy = vi.spyOn(authApi, 'register');
    renderRegister();

    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/name is required/i)).toBeInTheDocument();
    expect(
      screen.getByText(/please enter a valid email address/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/password must be at least 8 characters long/i)
    ).toBeInTheDocument();
    expect(registerSpy).not.toHaveBeenCalled();
  });

  it('registers, signs in with cookie JWT, and redirects to /events', async () => {
    const user = userEvent.setup();
    const token = createJwt();
    const createdUser = {
      id: 'user-99',
      name: 'Maya Lin',
      email: 'maya@example.com',
      role: 'user' as const,
      createdAt: '',
      updatedAt: '',
    };

    vi.spyOn(authApi, 'register').mockResolvedValue({ user: createdUser });
    vi.spyOn(authApi, 'login').mockResolvedValue({ token, user: createdUser });

    renderRegister();

    await user.type(screen.getByLabelText(/full name/i), 'Maya Lin');
    await user.type(
      screen.getByLabelText(/email address/i),
      'maya@example.com'
    );
    await user.type(screen.getByLabelText(/^password$/i), 'architect88');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText('Events Dashboard')).toBeInTheDocument();
    });
    expect(getAuthToken()).toBe(token);
  });

  it('shows API conflict error when email is already registered', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'register').mockRejectedValue(
      new ApiClientError(
        'An account with this email already exists',
        409,
        30002
      )
    );

    renderRegister();

    await user.type(screen.getByLabelText(/full name/i), 'Maya Lin');
    await user.type(
      screen.getByLabelText(/email address/i),
      'maya@example.com'
    );
    await user.type(screen.getByLabelText(/^password$/i), 'architect88');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      await screen.findByText(/an account with this email already exists/i)
    ).toBeInTheDocument();
  });
});
