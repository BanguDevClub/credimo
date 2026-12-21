import { ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useId, useState } from "react";

interface NumberInputProps {
  label: string;
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  hint?: string;
  badge?: string;
  compact?: boolean;
  disabled?: boolean;
  decimals?: number;
}

export function NumberInput({
  label,
  value,
  onChange,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  step = 1,
  prefix,
  suffix,
  hint,
  badge,
  compact = false,
  disabled = false,
  decimals,
}: NumberInputProps) {
  const inputId = useId();
  const [draft, setDraft] = useState<string>(formatValue(value, decimals));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(formatValue(value, decimals));
    }
  }, [value, decimals, isFocused]);

  const clamp = (n: number): number => Math.min(max, Math.max(min, n));

  const commitValue = (raw: string) => {
    const normalized = raw.replace(/\s+/g, "").replace(",", ".");
    const parsed = Number.parseFloat(normalized);
    if (Number.isFinite(parsed)) {
      const next = clamp(parsed);
      onChange(next);
      setDraft(formatValue(next, decimals));
    } else {
      setDraft(formatValue(value, decimals));
    }
  };

  const nudge = (direction: 1 | -1) => {
    if (disabled) return;
    const factor = 10000;
    const next = clamp(Math.round((value + direction * step) * factor) / factor);
    onChange(next);
    setDraft(formatValue(next, decimals));
  };

  return (
    <div className="field">
      <div className="field-row">
        <label htmlFor={inputId} className="field-label">
          {label}
        </label>
        {badge ? <span className="field-value-badge">{badge}</span> : null}
      </div>
      <div
        className={`input-shell ${compact ? "is-compact" : ""} ${disabled ? "is-disabled" : ""}`}
      >
        {prefix ? <span className="input-affix">{prefix}</span> : null}
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          className="input-native tabular"
          value={draft}
          disabled={disabled}
          onFocus={(e) => {
            setIsFocused(true);
            setDraft(String(value).replace(".", ","));
            e.target.select();
          }}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            const normalized = raw.replace(/\s+/g, "").replace(",", ".");
            const parsed = Number.parseFloat(normalized);
            if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
              onChange(parsed);
            }
          }}
          onBlur={() => {
            setIsFocused(false);
            commitValue(draft);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") {
              e.preventDefault();
              nudge(1);
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              nudge(-1);
            } else if (e.key === "Enter") {
              commitValue(draft);
              (e.target as HTMLInputElement).blur();
            }
          }}
        />
        {suffix ? <span className="input-affix">{suffix}</span> : null}
        {!disabled ? (
          <div className="input-steppers">
            <button
              type="button"
              tabIndex={-1}
              className="input-stepper-btn"
              aria-label={`Aumentar ${label}`}
              onClick={() => nudge(1)}
            >
              <ChevronUp size={12} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              className="input-stepper-btn"
              aria-label={`Diminuir ${label}`}
              onClick={() => nudge(-1)}
            >
              <ChevronDown size={12} />
            </button>
          </div>
        ) : null}
      </div>
      {hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

function formatValue(val: number, decimals?: number): string {
  if (!Number.isFinite(val)) return "0";
  if (decimals !== undefined) {
    return val.toFixed(decimals).replace(".", ",");
  }
  return String(val).replace(".", ",");
}
