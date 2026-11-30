import React from 'react';
import { Icon, IconName } from './Icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  iconPosition?: 'left' | 'right';
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'left',
  isLoading = false,
  disabled,
  className = '',
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-semibold rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A6192E] disabled:cursor-not-allowed disabled:opacity-60 select-none';

  const sizeStyles = {
    sm: 'min-h-[36px] px-3.5 text-xs gap-1.5',
    md: 'min-h-11 px-5 text-sm gap-2', // 44px min touch target
    lg: 'min-h-[48px] px-6 text-base gap-2.5',
  }[size];

  const variantStyles = {
    primary:
      'bg-[#A6192E] text-white hover:bg-[#8B1527] active:bg-[#7A1020] shadow-xs disabled:bg-zinc-200 disabled:text-zinc-500',
    secondary:
      'border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 active:bg-zinc-100 shadow-xs disabled:bg-zinc-100 disabled:text-zinc-400',
    danger:
      'bg-[#7A1020] text-white hover:bg-[#600C19] active:bg-[#4C0913] shadow-xs disabled:bg-zinc-200 disabled:text-zinc-500',
    ghost:
      'bg-transparent text-zinc-700 hover:bg-zinc-100 active:bg-zinc-200 disabled:text-zinc-400',
    outline:
      'border border-[#A6192E] bg-transparent text-[#A6192E] hover:bg-[#FDECEE] active:bg-[#F9D7DC] disabled:border-zinc-300 disabled:text-zinc-400',
  }[variant];

  return (
    <button
      className={`${baseStyles} ${sizeStyles} ${variantStyles} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <svg
          className="h-4 w-4 animate-spin"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8v8H4z"
          />
        </svg>
      ) : (
        <>
          {icon && iconPosition === 'left' && (
            <Icon name={icon} className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
          )}
          {children}
          {icon && iconPosition === 'right' && (
            <Icon name={icon} className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
          )}
        </>
      )}
    </button>
  );
};
