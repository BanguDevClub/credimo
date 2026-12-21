import { Check } from "lucide-react";
import type { CSSProperties } from "react";

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
  accentColor?: string;
}

export function Checkbox({ checked, onChange, ariaLabel, accentColor }: CheckboxProps) {
  const style = accentColor ? ({ "--check-color": accentColor } as CSSProperties) : undefined;
  return (
    <label className="checkbox-wrap" style={style}>
      <input
        type="checkbox"
        checked={checked}
        aria-label={ariaLabel}
        className="checkbox-native"
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="checkbox-box" aria-hidden="true">
        {checked ? <Check size={12} strokeWidth={3} /> : null}
      </span>
    </label>
  );
}
