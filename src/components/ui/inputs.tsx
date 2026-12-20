import { Check, ChevronDown, Minus, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  hint?: string;
  decimals?: number;
  showSteppers?: boolean;
  disabled?: boolean;
}

export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  step = 1,
  prefix,
  suffix,
  hint,
  decimals = 0,
  showSteppers = false,
  disabled = false,
}: NumberFieldProps) {
  const inputId = useId();
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");

  const displayFormatted = Number.isFinite(value)
    ? value.toLocaleString("pt-BR", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })
    : "0";

  const commit = (raw: string) => {
    const cleaned = raw
      .trim()
      .replaceAll(".", "")
      .replace(",", ".")
      .replace(/[^\d.-]/g, "");
    const parsed = Number.parseFloat(cleaned);
    if (Number.isFinite(parsed)) {
      const clamped = Math.min(max, Math.max(min, parsed));
      onChange(decimals > 0 ? Number(clamped.toFixed(decimals)) : clamped);
    }
  };

  const handleFocus = () => {
    setFocused(true);
    setDraft(Number.isFinite(value) ? value.toFixed(decimals).replace(".", ",") : "0");
  };

  const handleBlur = () => {
    commit(draft);
    setFocused(false);
  };

  const handleStep = (direction: -1 | 1) => {
    const next = Math.min(max, Math.max(min, value + direction * step));
    onChange(decimals > 0 ? Number(next.toFixed(decimals)) : next);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="text-xs font-semibold text-[var(--text-secondary)] tracking-tight"
        >
          {label}
        </label>
        {hint && <span className="text-[11px] font-medium text-[var(--text-muted)]">{hint}</span>}
      </div>
      <div
        className={`flex h-10 items-center rounded-xl border bg-[var(--surface-card)] transition-colors ${
          disabled
            ? "opacity-55 border-[var(--border-subtle)] cursor-not-allowed"
            : focused
              ? "border-[var(--border-focus)] ring-2 ring-[var(--border-focus)]/20"
              : "border-[var(--border-strong)] hover:border-[var(--text-muted)]"
        }`}
      >
        {prefix && (
          <span className="pl-3 pr-1 text-xs font-semibold text-[var(--text-muted)] select-none">
            {prefix}
          </span>
        )}
        <input
          id={inputId}
          type="text"
          inputMode={decimals > 0 ? "decimal" : "numeric"}
          disabled={disabled}
          value={focused ? draft : displayFormatted}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onChange={(e) => {
            setDraft(e.target.value);
            const cleaned = e.target.value
              .trim()
              .replaceAll(".", "")
              .replace(",", ".")
              .replace(/[^\d.-]/g, "");
            const parsed = Number.parseFloat(cleaned);
            if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
              onChange(decimals > 0 ? Number(parsed.toFixed(decimals)) : parsed);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              (e.target as HTMLInputElement).blur();
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              handleStep(1);
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              handleStep(-1);
            }
          }}
          className={`h-full w-full min-w-0 bg-transparent text-sm font-semibold text-[var(--text-primary)] font-numeric focus:outline-none ${
            prefix ? "pl-1" : "pl-3"
          } ${suffix || showSteppers ? "pr-1" : "pr-3"}`}
        />
        {suffix && (
          <span className="pr-2.5 pl-1 text-xs font-semibold text-[var(--text-muted)] select-none whitespace-nowrap">
            {suffix}
          </span>
        )}
        {showSteppers && !disabled && (
          <div className="flex h-full items-center border-l border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label={`Diminuir ${label}`}
              className="flex h-full w-8 items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer rounded-none"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label={`Aumentar ${label}`}
              className="flex h-full w-8 items-center justify-center border-l border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer rounded-r-xl"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface SliderFieldProps {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  valueLabel?: string;
  minLabel?: string;
  maxLabel?: string;
  disabled?: boolean;
}

export function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  valueLabel,
  minLabel,
  maxLabel,
  disabled = false,
}: SliderFieldProps) {
  const id = useId();
  const clamped = Math.min(max, Math.max(min, value));
  const pct = max > min ? ((clamped - min) / (max - min)) * 100 : 0;

  return (
    <div className="flex flex-col gap-1.5">
      {(label || valueLabel) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <label htmlFor={id} className="text-xs font-semibold text-[var(--text-secondary)]">
              {label}
            </label>
          )}
          {valueLabel && (
            <span className="text-xs font-bold font-numeric text-[var(--accent-primary)]">
              {valueLabel}
            </span>
          )}
        </div>
      )}
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={clamped}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="credimo-slider disabled:opacity-50 disabled:cursor-not-allowed"
        style={{
          background: `linear-gradient(to right, var(--accent-primary) 0%, var(--accent-primary) ${pct}%, var(--surface-muted) ${pct}%, var(--surface-muted) 100%)`,
        }}
      />
      {(minLabel || maxLabel) && (
        <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)] font-numeric">
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </div>
      )}
    </div>
  );
}

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  description?: string;
}

interface SelectProps<T extends string> {
  label: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
}

export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const listId = useId();

  const selected = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    const currentIndex = options.findIndex((o) => o.value === value);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        const next = options[(currentIndex + 1) % options.length];
        if (next) onChange(next.value);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        const prev = options[(currentIndex - 1 + options.length) % options.length];
        if (prev) onChange(prev.value);
      }
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setOpen((o) => !o);
    }
  };

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      <span
        id={labelId}
        className="text-xs font-semibold text-[var(--text-secondary)] tracking-tight"
      >
        {label}
      </span>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={labelId}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={handleKeyDown}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border px-3 text-left text-sm font-semibold text-[var(--text-primary)] bg-[var(--surface-card)] cursor-pointer transition-colors disabled:opacity-55 disabled:cursor-not-allowed ${
          open
            ? "border-[var(--border-focus)] ring-2 ring-[var(--border-focus)]/20"
            : "border-[var(--border-strong)] hover:border-[var(--text-muted)]"
        }`}
      >
        <span className="truncate">{selected?.label ?? "Selecione..."}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform ${
            open ? "rotate-180 text-[var(--accent-primary)]" : ""
          }`}
        />
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          className="absolute top-[calc(100%+6px)] left-0 right-0 z-50 max-h-64 overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-1.5 shadow-[var(--shadow-popover)] flex flex-col gap-0.5"
        >
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={`flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] font-semibold"
                    : "text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
                }`}
              >
                <div className="min-w-0">
                  <div className="leading-snug">{option.label}</div>
                  {option.description && (
                    <div className="mt-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                      {option.description}
                    </div>
                  )}
                </div>
                {isSelected && <Check className="mt-0.5 h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface SwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function Switch({ label, description, checked, onChange, disabled = false }: SwitchProps) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-3 py-1">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className={`block text-xs font-semibold text-[var(--text-primary)] leading-snug ${
            disabled ? "opacity-55 cursor-not-allowed" : "cursor-pointer"
          }`}
        >
          {label}
        </label>
        {description && (
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)] leading-snug">{description}</p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          checked
            ? "bg-[var(--accent-primary)] border-[var(--accent-primary)]"
            : "bg-[var(--surface-muted)] border-[var(--border-strong)]"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-[var(--surface-card)] shadow-sm transition-transform ${
            checked ? "translate-x-5.5" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  colorDot?: string;
  disabled?: boolean;
  subtitle?: string;
}

export function Checkbox({
  label,
  checked,
  onChange,
  colorDot,
  disabled = false,
  subtitle,
}: CheckboxProps) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors select-none ${
        disabled
          ? "opacity-50 cursor-not-allowed border-[var(--border-subtle)] bg-[var(--surface-muted)] text-[var(--text-muted)]"
          : checked
            ? "cursor-pointer border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--text-primary)] shadow-xs"
            : "cursor-pointer border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
      }`}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only"
      />
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
          checked
            ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--text-inverse)]"
            : "border-[var(--border-strong)] bg-[var(--surface-card)]"
        }`}
        aria-hidden="true"
      >
        {checked && <Check className="h-3 w-3 stroke-[3]" />}
      </span>
      {colorDot && (
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/15"
          style={{ backgroundColor: colorDot }}
          aria-hidden="true"
        />
      )}
      <span className="truncate">{label}</span>
      {subtitle && (
        <span className="text-[10px] font-medium text-[var(--text-muted)]">{subtitle}</span>
      )}
    </label>
  );
}

interface SegmentedControlProps<T extends string> {
  ariaLabel: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  fullWidth?: boolean;
}

export function SegmentedControl<T extends string>({
  ariaLabel,
  value,
  options,
  onChange,
  size = "md",
  fullWidth = false,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-1 ${
        fullWidth ? "w-full" : ""
      }`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`cursor-pointer rounded-lg font-semibold transition-all whitespace-nowrap ${
              fullWidth ? "flex-1" : ""
            } ${size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-xs sm:text-sm"} ${
              active
                ? "bg-[var(--surface-card)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-strong)]/60"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
