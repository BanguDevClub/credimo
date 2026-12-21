import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  dotColor?: string;
}

interface CustomSelectProps<T extends string = string> {
  label?: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (next: T) => void;
  compact?: boolean;
  ariaLabel?: string;
}

export function CustomSelect<T extends string = string>({
  label,
  value,
  options,
  onChange,
  compact = false,
  ariaLabel,
}: CustomSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const listboxId = useId();

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const selected = options[selectedIndex];

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const openDropdown = () => {
    setActiveIndex(selectedIndex);
    setOpen(true);
  };

  const selectOption = (opt: SelectOption<T>) => {
    onChange(opt.value);
    setOpen(false);
  };

  return (
    <div className={label ? "field" : "select-root"} ref={rootRef}>
      {label ? (
        <span id={labelId} className="field-label">
          {label}
        </span>
      ) : null}
      <div className="select-root">
        <button
          type="button"
          className={`select-trigger ${compact ? "is-compact" : ""}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-labelledby={label ? labelId : undefined}
          aria-label={!label ? ariaLabel : undefined}
          onClick={() => (open ? setOpen(false) : openDropdown())}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (!open) {
                openDropdown();
              } else {
                setActiveIndex((prev) => Math.min(options.length - 1, prev + 1));
              }
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              if (!open) {
                openDropdown();
              } else {
                setActiveIndex((prev) => Math.max(0, prev - 1));
              }
            } else if (e.key === "Enter" || e.key === " ") {
              if (open) {
                e.preventDefault();
                const activeOpt = options[activeIndex];
                if (activeOpt) selectOption(activeOpt);
              }
            } else if (e.key === "Escape" && open) {
              e.preventDefault();
              setOpen(false);
            }
          }}
        >
          <span className="select-value">
            {selected?.dotColor ? (
              <span className="color-dot" style={{ backgroundColor: selected.dotColor }} />
            ) : null}
            <span>{selected?.label ?? "Selecionar"}</span>
          </span>
          <ChevronDown
            size={15}
            style={{
              flexShrink: 0,
              color: "var(--text-muted)",
              transform: open ? "rotate(180deg)" : "none",
              transition: "transform 140ms ease",
            }}
          />
        </button>

        {open ? (
          <div
            id={listboxId}
            role="listbox"
            className="select-popover"
            aria-label={ariaLabel ?? label}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isActive = idx === activeIndex;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`select-option ${isActive ? "is-active" : ""}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => selectOption(opt)}
                >
                  <span
                    style={{ display: "flex", alignItems: "center", gap: "0.45rem", minWidth: 0 }}
                  >
                    {opt.dotColor ? (
                      <span className="color-dot" style={{ backgroundColor: opt.dotColor }} />
                    ) : null}
                    <span style={{ minWidth: 0, textAlign: "left" }}>
                      <span style={{ display: "block" }}>{opt.label}</span>
                      {opt.description ? (
                        <span className="select-option-desc">{opt.description}</span>
                      ) : null}
                    </span>
                  </span>
                  {isSelected ? <Check size={14} style={{ flexShrink: 0 }} /> : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
