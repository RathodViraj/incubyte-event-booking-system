import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { deleteCookie, getCookie, setCookie } from '../../utils/cookies';
import { ThemeProvider, THEME_COOKIE, useTheme } from './ThemeContext';

function ThemeProbe() {
  const { theme, toggleTheme, setTheme } = useTheme();
  return (
    <div>
      <span data-testid="theme-value">{theme}</span>
      <button type="button" onClick={toggleTheme}>
        Toggle Theme
      </button>
      <button type="button" onClick={() => setTheme('dark')}>
        Force Dark
      </button>
    </div>
  );
}

describe('ThemeContext', () => {
  afterEach(() => {
    deleteCookie(THEME_COOKIE);
    document.documentElement.classList.remove('dark');
  });

  it('defaults to light when no cookie is set and toggles between light and dark', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(screen.getByTestId('theme-value')).toHaveTextContent('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    await user.click(screen.getByRole('button', { name: /toggle theme/i }));

    expect(screen.getByTestId('theme-value')).toHaveTextContent('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(getCookie(THEME_COOKIE)).toBe('dark');
  });

  it('hydrates initial theme from cookie', () => {
    setCookie(THEME_COOKIE, 'dark');

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(screen.getByTestId('theme-value')).toHaveTextContent('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
