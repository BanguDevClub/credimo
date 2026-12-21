import type { CSSProperties } from "react";
import { useId } from "react";

interface RangeSliderProps {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (next: number) => void;
  displayValue?: string;
  className?: string;
  ariaLabel?: string;
  disabled?: boolean;
}

export function RangeSlider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  displayValue,
  className,
  ariaLabel,
  disabled = false,
}: RangeSliderProps) {
  const id = useId();
  const safeSpan = Math.max(1e-9, max - min);
  const progress = Math.max(0, Math.min(100, ((value - min) / safeSpan) * 100));
  const style = { "--progress": `${progress}%` } as CSSProperties;

  return (
    <div className={label ? "field" : undefined}>
      {label ? (
        <div className="field-row">
          <label htmlFor={id} className="field-label">
            {label}
          </label>
          {displayValue ? <span className="field-value-badge">{displayValue}</span> : null}
        </div>
      ) : null}
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        disabled={disabled}
        aria-label={ariaLabel ?? label}
        style={style}
        className={`range-input ${className ?? ""}`.trim()}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
