import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { BrandMark } from './BrandMark';
import { CloseIcon, MenuIcon } from './Icons';
import { ThemeToggle } from './ThemeToggle';

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return `relative px-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-150 ${
    isActive
      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
  }`;
}

export function Navbar() {
  const { user, isAuthenticated, isAdmin, isStaff, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    const loginDestination = isStaff
      ? '/staff/login'
      : isAdmin
        ? '/admin/login'
        : '/login';
    logout();
    setMobileOpen(false);
    navigate(loginDestination);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <BrandMark />

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {!isStaff && (
              <NavLink to="/events" className={navLinkClass}>
                Events
              </NavLink>
            )}
            {isAuthenticated && !isAdmin && !isStaff && (
              <NavLink to="/bookings" className={navLinkClass}>
                My Bookings
              </NavLink>
            )}
            {isAdmin && (
              <NavLink to="/admin" className={navLinkClass}>
                Admin Studio
              </NavLink>
            )}
            {isStaff && (
              <NavLink to="/staff" className={navLinkClass}>
                Staff Check-In
              </NavLink>
            )}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle compact />

          {isAuthenticated && user ? (
            <div className="flex items-center gap-2.5 pl-2 border-l border-[var(--border-hairline)]">
              <div className="flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1">
                <span className="text-xs font-semibold text-[var(--ink-primary)] max-w-[140px] truncate">
                  {user.name}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                    isAdmin
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                  }`}
                >
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="btn-ticket rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)] cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pl-2 border-l border-[var(--border-hairline)]">
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="btn-ticket rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle compact />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={
              mobileOpen ? 'Close navigation menu' : 'Open navigation menu'
            }
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-primary)]"
          >
            {mobileOpen ? (
              <CloseIcon className="h-5 w-5" />
            ) : (
              <MenuIcon className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
            {!isStaff && (
              <NavLink
                to="/events"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                Events
              </NavLink>
            )}
            {isAuthenticated && !isAdmin && !isStaff && (
              <NavLink
                to="/bookings"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                My Bookings
              </NavLink>
            )}
            {isAdmin && (
              <NavLink
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                Admin Studio
              </NavLink>
            )}
            {isStaff && (
              <NavLink
                to="/staff"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                Staff Check-In
              </NavLink>
            )}
          </nav>

          <div className="mt-4 pt-3 border-t border-[var(--border-hairline)]">
            {isAuthenticated && user ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    {user.name}
                  </p>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                    {user.role} · {user.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn-ticket rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)]"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-lg border border-[var(--border-strong)] px-3 py-2 text-center text-sm font-semibold text-[var(--ink-primary)]"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="btn-ticket flex-1 rounded-lg bg-[var(--accent)] px-3 py-2 text-center text-sm font-semibold text-white"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
