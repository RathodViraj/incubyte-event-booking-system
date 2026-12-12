import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { ArrowRightIcon } from './Icons';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'warning' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  isLoading?: boolean;
  loadingLabel?: string;
  showArrow?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  isLoading = false,
  loadingLabel,
  showArrow = false,
  disabled,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white border border-transparent shadow-[0_10px_24px_-10px_var(--accent)]',
    secondary:
      'bg-[var(--surface-elevated)] hover:bg-[var(--surface-subtle)] text-[var(--ink-primary)] border border-[var(--border-strong)]',
    ghost:
      'bg-transparent hover:bg-[var(--surface-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] border border-transparent',
    warning:
      'bg-amber-500 hover:bg-amber-600 text-slate-950 border border-amber-400/50 shadow-[0_10px_24px_-10px_rgba(245,158,11,0.5)]',
    danger:
      'bg-rose-600 hover:bg-rose-700 text-white border border-rose-500/40 shadow-[0_10px_24px_-10px_rgba(225,29,72,0.5)]',
  };

  const isDisabled = Boolean(disabled || isLoading);

  return (
    <button
      disabled={isDisabled}
      className={`btn-ticket group inline-flex items-center justify-center gap-2.5 rounded-xl px-5 py-3 text-sm font-semibold tracking-tight cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${variantClasses[variant]} ${className}`}
      {...rest}
    >
      {isLoading ? (
        <>
          <span
            className="inline-flex h-4 items-end gap-0.5"
            aria-hidden="true"
          >
            <span className="h-3.5 w-1 rounded-full bg-current animate-bar-1" />
            <span className="h-3.5 w-1 rounded-full bg-current animate-bar-2" />
            <span className="h-3.5 w-1 rounded-full bg-current animate-bar-3" />
          </span>
          <span>{loadingLabel ?? children}</span>
        </>
      ) : (
        <>
          <span>{children}</span>
          {showArrow && (
            <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          )}
        </>
      )}
    </button>
  );
}
