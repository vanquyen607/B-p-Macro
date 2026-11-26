import React, { useEffect, useRef, useState } from 'react';

interface NumericTextInputProps {
  value: number;
  onCommit: (n: number) => void;
  min?: number;
  max?: number;
  step?: number | string;
  required?: boolean;
  className?: string;
  ariaLabel?: string;
  decimal?: boolean;
}

// A number input that keeps the raw typed text in local state, so the field
// can be cleared and retyped digit-by-digit. A plain number-state controlled
// input snaps back to a fallback (0) the moment it is emptied, which makes it
// impossible to clear the field and type a new value. The parsed value is
// committed on every valid keystroke; programmatic value changes are
// followed unless this field is currently being edited.
export const NumericTextInput: React.FC<NumericTextInputProps> = ({
  value,
  onCommit,
  min,
  max,
  step,
  required,
  className,
  ariaLabel,
  decimal,
}) => {
  const [text, setText] = useState<string>(String(value));
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (document.activeElement !== ref.current) {
      setText(String(value));
    }
  }, [value]);

  return (
    <input
      ref={ref}
      type="number"
      inputMode={decimal ? 'decimal' : 'numeric'}
      min={min}
      max={max}
      step={step}
      required={required}
      aria-label={ariaLabel}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value.trim() !== '' && Number.isFinite(n)) {
          onCommit(n);
        }
      }}
      onBlur={() => {
        const n = Number(text);
        if (text.trim() === '' || !Number.isFinite(n)) {
          setText(String(value));
        }
      }}
      className={className}
    />
  );
};
