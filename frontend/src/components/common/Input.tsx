import React from 'react';
import { Icon, IconName } from './Icon';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: IconName;
  rightIcon?: IconName;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  helperText,
  leftIcon,
  rightIcon,
  className = '',
  id,
  ...props
}) => {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full text-left">
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-700"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <div className="pointer-events-none absolute left-3 flex items-center text-zinc-400">
            <Icon name={leftIcon} className="h-4 w-4" />
          </div>
        )}
        <input
          id={inputId}
          className={`min-h-11 w-full rounded-lg border bg-white px-3.5 text-sm text-zinc-900 transition placeholder:text-zinc-400 focus:border-[#A6192E] focus:outline-none focus:ring-1 focus:ring-[#A6192E] disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-500 ${
            leftIcon ? 'pl-9' : ''
          } ${rightIcon ? 'pr-9' : ''} ${
            error
              ? 'border-[#7A1020] bg-[#FDECEE]/30 focus:border-[#7A1020] focus:ring-[#7A1020]'
              : 'border-zinc-200'
          } ${className}`}
          {...props}
        />
        {rightIcon && (
          <div className="pointer-events-none absolute right-3 flex items-center text-zinc-400">
            <Icon name={rightIcon} className="h-4 w-4" />
          </div>
        )}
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
