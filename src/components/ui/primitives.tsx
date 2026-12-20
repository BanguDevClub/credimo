import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function Card({ children, className = "", ...rest }: CardProps) {
  return (
    <div
      className={`rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-[0_1px_2px_rgb(11_18_32_/_0.05)] ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export function Button({
  variant = "secondary",
  size = "md",
  type = "button",
  className = "",
  ...rest
}: ButtonProps) {
  const variantClasses = {
    primary:
      "bg-[var(--accent-primary)] text-[var(--text-inverse)] hover:bg-[var(--accent-primary-hover)] border border-transparent font-semibold",
    secondary:
      "bg-[var(--surface-card)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--surface-muted)] font-semibold",
    ghost:
      "bg-transparent text-[var(--text-secondary)] border border-transparent hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)] font-medium",
    danger:
      "bg-[var(--accent-danger-soft)] text-[var(--accent-danger)] border border-[var(--accent-danger)]/40 hover:opacity-90 font-semibold",
  }[variant];

  const sizeClasses = {
    sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
    md: "h-10 px-4 text-sm gap-2 rounded-xl",
    lg: "h-11 px-5 text-sm gap-2 rounded-xl",
  }[size];

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${variantClasses} ${sizeClasses} ${className}`}
      {...rest}
    />
  );
}

interface BadgeProps {
  tone?: "neutral" | "primary" | "success" | "warning" | "danger";
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = "neutral", children, className = "" }: BadgeProps) {
  const toneClasses = {
    neutral:
      "bg-[var(--surface-muted)] text-[var(--text-secondary)] border border-[var(--border-subtle)]",
    primary:
      "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/30",
    success:
      "bg-[var(--accent-success-soft)] text-[var(--accent-success)] border border-[var(--accent-success)]/30",
    warning:
      "bg-[var(--accent-warning-soft)] text-[var(--accent-warning)] border border-[var(--accent-warning)]/35",
    danger:
      "bg-[var(--accent-danger-soft)] text-[var(--accent-danger)] border border-[var(--accent-danger)]/35",
  }[tone];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-tight ${toneClasses} ${className}`}
    >
      {children}
    </span>
  );
}

interface SectionHeadingProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function SectionHeading({ icon, title, description, actions }: SectionHeadingProps) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-start gap-2.5">
        {icon && (
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
            {icon}
          </div>
        )}
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)] tracking-tight leading-snug">
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-sm text-[var(--text-muted)] leading-relaxed">{description}</p>
          )}
        </div>
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}
