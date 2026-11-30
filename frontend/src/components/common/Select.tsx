import React from 'react';
import { Icon } from './Icon';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  options: SelectOption[];
}

export const Select: React.FC<SelectProps> = ({
  label,
  error,
  helperText,
  options,
  className = '',
  id,
  ...props
}) => {
  const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full text-left">
      {label && (
        <label
          htmlFor={selectId}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-700"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <select
          id={selectId}
          className={`min-h-11 w-full appearance-none rounded-lg border bg-white px-3.5 pr-10 text-sm text-zinc-900 transition focus:border-[#A6192E] focus:outline-none focus:ring-1 focus:ring-[#A6192E] disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-500 ${
            error
              ? 'border-[#7A1020] bg-[#FDECEE]/30 focus:border-[#7A1020] focus:ring-[#7A1020]'
              : 'border-zinc-200'
          } ${className}`}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute right-3 flex items-center text-zinc-500">
          <Icon name="chevronDown" className="h-4 w-4" />
        </div>
      </div>
      {error ? (
        <p className="mt-1 text-xs text-[#7A1020] flex items-center gap-1">
          <Icon name="warning" className="h-3 w-3" />
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p className="mt-1 text-xs text-zinc-500">{helperText}</p>
      ) : null}
    </div>
  );
};
