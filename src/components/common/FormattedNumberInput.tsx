import React, { useEffect, useState } from 'react';

export interface FormattedNumberInputProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  allowNegative?: boolean;
  allowDecimal?: boolean;
  maxDecimals?: number;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  name?: string;
  prefix?: string;
  suffix?: string;
  className?: string;
  inputClassName?: string;
  ariaLabel?: string;
}

/**
 * Format angka murni ke format ribuan Indonesia dengan pemisah titik (misal: 1.000.000 atau 5.250.000.000).
 * Jika allowDecimal aktif, bagian desimal dipisahkan dengan koma (misal: 1.723.493,60).
 */
export function formatIndonesianNumberInput(
  value: number,
  allowDecimal = false,
  maxDecimals = 2
): string {
  if (!Number.isFinite(value)) return '0';
  if (!allowDecimal) {
    return Math.round(value).toLocaleString('id-ID');
  }
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

function formatDigitGroupWithDots(digits: string): string {
  if (!digits) return '';
  const stripped = digits.replace(/^0+(?=\d)/, '');
  return stripped.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function parseRawIndonesianInput(
  raw: string,
  allowNegative: boolean,
  allowDecimal: boolean,
  maxDecimals: number
): { display: string; numeric: number | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { display: '', numeric: 0 };
  }

  const isNegative = allowNegative && trimmed.startsWith('-');
  const signPrefix = isNegative ? '-' : '';

  if (trimmed === '-' && allowNegative) {
    return { display: '-', numeric: null };
  }

  if (allowDecimal) {
    // Strip currency text & thousand dots; keep digits and first comma
    const cleaned = trimmed.replace(/[^0-9,]/g, '');
    const commaIdx = cleaned.indexOf(',');
    const intRaw = commaIdx >= 0 ? cleaned.slice(0, commaIdx) : cleaned;
    const decRaw =
      commaIdx >= 0 ? cleaned.slice(commaIdx + 1).replace(/,/g, '').slice(0, maxDecimals) : null;

    const formattedInt = intRaw ? formatDigitGroupWithDots(intRaw) : decRaw !== null ? '0' : '';
    const display =
      decRaw !== null ? `${signPrefix}${formattedInt},${decRaw}` : `${signPrefix}${formattedInt}`;

    if (!intRaw && !decRaw) {
      return { display: signPrefix, numeric: null };
    }
    const numStr = `${signPrefix}${intRaw || '0'}${decRaw !== null ? `.${decRaw}` : ''}`;
    const parsed = parseFloat(numStr);
    return { display, numeric: Number.isFinite(parsed) ? parsed : 0 };
  }

  // Integer mode: strip everything except digits
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) {
    return { display: signPrefix, numeric: isNegative ? null : 0 };
  }
  const formatted = `${signPrefix}${formatDigitGroupWithDots(digits)}`;
  const parsed = parseInt(`${signPrefix}${digits}`, 10);
  return { display: formatted, numeric: Number.isFinite(parsed) ? parsed : 0 };
}

export const FormattedNumberInput: React.FC<FormattedNumberInputProps> = ({
  value,
  onChange,
  min,
  max,
  allowNegative = false,
  allowDecimal = false,
  maxDecimals = 2,
  placeholder = '0',
  disabled = false,
  id,
  name,
  prefix,
  suffix,
  className = '',
  inputClassName = '',
  ariaLabel,
}) => {
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState<string>(() =>
    formatIndonesianNumberInput(value, allowDecimal, maxDecimals)
  );

  // Sync external state updates cleanly when not actively editing intermediate states
  useEffect(() => {
    if (!focused) {
      setText(formatIndonesianNumberInput(value, allowDecimal, maxDecimals));
    }
  }, [value, allowDecimal, maxDecimals, focused]);

  const clampValue = (num: number): number => {
    let next = num;
    if (min !== undefined && next < min) next = min;
    if (max !== undefined && next > max) next = max;
    return next;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { display, numeric } = parseRawIndonesianInput(
      e.target.value,
      allowNegative,
      allowDecimal,
      maxDecimals
    );

    if (numeric === null) {
      setText(display);
      return;
    }

    const clamped = clampValue(numeric);
    if (clamped !== numeric) {
      setText(formatIndonesianNumberInput(clamped, allowDecimal, maxDecimals));
    } else {
      setText(display);
    }
    onChange(clamped);
  };

  const handleBlur = () => {
    setFocused(false);
    const { numeric } = parseRawIndonesianInput(text, allowNegative, allowDecimal, maxDecimals);
    const finalNum = clampValue(numeric ?? 0);
    setText(formatIndonesianNumberInput(finalNum, allowDecimal, maxDecimals));
    if (finalNum !== value) {
      onChange(finalNum);
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setFocused(true);
    // Select text on focus when value is 0 for quick overwrite
    if (value === 0) {
      window.requestAnimationFrame(() => e.target.select());
    }
  };

  if (prefix || suffix) {
    return (
      <div className={`relative flex items-center ${className}`}>
        {prefix && (
          <span className="absolute left-3 text-xs font-medium text-slate-500 pointer-events-none select-none">
            {prefix}
          </span>
        )}
        <input
          id={id}
          name={name}
          type="text"
          inputMode={allowDecimal ? 'decimal' : 'numeric'}
          aria-label={ariaLabel}
          disabled={disabled}
          value={text}
          placeholder={placeholder}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onChange={handleChange}
          className={`w-full num bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100 disabled:text-slate-400 ${
            prefix ? 'pl-9' : 'pl-2.5'
          } ${suffix ? 'pr-12' : 'pr-2.5'} ${inputClassName}`}
        />
        {suffix && (
          <span className="absolute right-3 text-[11px] font-medium text-slate-400 pointer-events-none select-none">
            {suffix}
          </span>
        )}
      </div>
    );
  }

  return (
    <input
      id={id}
      name={name}
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      aria-label={ariaLabel}
      disabled={disabled}
      value={text}
      placeholder={placeholder}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onChange={handleChange}
      className={`num bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100 disabled:text-slate-400 ${className} ${inputClassName}`}
    />
  );
};
