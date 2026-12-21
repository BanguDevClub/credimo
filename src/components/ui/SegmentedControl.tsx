import type { ReactNode } from "react";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (next: T) => void;
  ariaLabel: string;
  size?: "md" | "sm";
  fullWidth?: boolean;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  size = "md",
  fullWidth = false,
}: SegmentedControlProps<T>) {
  return (
    <fieldset
      aria-label={ariaLabel}
      className={`segmented ${size === "sm" ? "segmented-sm" : ""} ${fullWidth ? "segmented-full" : ""}`.trim()}
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          aria-pressed={opt.value === value}
          className="segmented-btn"
          onClick={() => onChange(opt.value)}
        >
          {opt.icon}
          <span>{opt.label}</span>
        </button>
      ))}
    </fieldset>
  );
}
