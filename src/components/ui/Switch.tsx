import { useId } from "react";

interface SwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({ label, description, checked, onChange }: SwitchProps) {
  const switchId = useId();
  return (
    <div className="switch-row">
      <div style={{ minWidth: 0 }}>
        <label
          htmlFor={switchId}
          className="field-label"
          style={{ cursor: "pointer", display: "block" }}
        >
          {label}
        </label>
        {description ? <div className="field-hint">{description}</div> : null}
      </div>
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        className="switch-track"
        onClick={() => onChange(!checked)}
      >
        <span className="switch-thumb" />
      </button>
    </div>
  );
}
