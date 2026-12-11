import { useTheme } from '../features/theme/ThemeContext';
import { MoonIcon, SunIcon } from './Icons';

interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="group inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] shadow-2xs transition-all duration-200 hover:border-[var(--border-strong)] active:scale-95 cursor-pointer"
    >
      <span
        className={`relative flex h-5 w-5 items-center justify-center rounded-full transition-transform duration-300 ${
          isDark
            ? 'bg-zinc-800 text-amber-300 group-hover:rotate-12'
            : 'bg-amber-500/15 text-amber-700 group-hover:-rotate-12'
        }`}
      >
        {isDark ? (
          <MoonIcon className="h-3.5 w-3.5" />
        ) : (
          <SunIcon className="h-3.5 w-3.5" />
        )}
      </span>
      {!compact && (
        <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
          {isDark ? 'Stage Dark' : 'Paper Light'}
        </span>
      )}
    </button>
  );
}
