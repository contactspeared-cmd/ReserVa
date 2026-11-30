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
    <div className="res-form-group">
      {label && (
        <label htmlFor={inputId} className="res-label">
          {label}
        </label>
      )}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        {leftIcon && (
          <div style={{ position: 'absolute', left: '12px', pointerEvents: 'none', color: 'var(--color-text-muted)', display: 'flex' }}>
            <Icon name={leftIcon} size={16} />
          </div>
        )}
        <input
          id={inputId}
          className={`res-input-field ${error ? 'res-input-field--error' : ''} ${className}`}
          style={{
            paddingLeft: leftIcon ? '36px' : undefined,
            paddingRight: rightIcon ? '36px' : undefined,
          }}
          {...props}
        />
        {rightIcon && (
          <div style={{ position: 'absolute', right: '12px', pointerEvents: 'none', color: 'var(--color-text-muted)', display: 'flex' }}>
            <Icon name={rightIcon} size={16} />
          </div>
        )}
      </div>
      {error && <p className="res-error-text">{error}</p>}
      {helperText && !error && <p className="res-helper-text">{helperText}</p>}
    </div>
  );
};
