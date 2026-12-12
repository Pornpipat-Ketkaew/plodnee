import { useEffect, useId, useRef, useState } from 'react';
import { parseAmount } from '../model';

interface Props {
  id?: string;
  label: string;
  value: number;
  onChange: (v: number) => void;
  max?: number;
  integer?: boolean;
  big?: boolean;
  invalidText: string;
  inputRef?: React.Ref<HTMLInputElement>;
}

const fmt = (v: number) => (v ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '');

/**
 * Text input for amounts. Accepts "48,000", spaces and Thai digits, shows thousands separators
 * when not focused, and reports text it cannot read instead of silently using a wrong number.
 */
export function NumberField({ id, label, value, onChange, max, integer, big, invalidText, inputRef }: Props) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [text, setText] = useState(fmt(value));
  const [invalid, setInvalid] = useState(false);
  const focused = useRef(false);
  const last = useRef(value);

  // Follow outside changes (example data, import, type change) without fighting the user's typing.
  useEffect(() => {
    if (value !== last.current) {
      last.current = value;
      if (!focused.current) setText(fmt(value));
    }
  }, [value]);

  return (
    <label className={`field${big ? ' big' : ''}`} htmlFor={inputId}>
      <span>{label}</span>
      <input
        id={inputId}
        ref={inputRef}
        type="text"
        inputMode={integer ? 'numeric' : 'decimal'}
        autoComplete="off"
        value={text}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${inputId}-err` : undefined}
        onFocus={() => { focused.current = true; }}
        onBlur={() => { focused.current = false; if (!invalid) setText(fmt(last.current)); }}
        onChange={(e) => {
          setText(e.target.value);
          const parsed = parseAmount(e.target.value);
          if (parsed === null) { setInvalid(true); return; }
          setInvalid(false);
          let v = integer ? Math.round(parsed) : parsed;
          if (max !== undefined) v = Math.min(v, max);
          last.current = v;
          onChange(v);
        }}
      />
      {invalid && <em id={`${inputId}-err`} className="field-error">{invalidText}</em>}
    </label>
  );
}
