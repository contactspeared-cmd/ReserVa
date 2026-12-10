import React, { useId, useState } from 'react';
import { Icon } from './Icon';

function Label({ htmlFor, label, optional, required }) {
  if (!label) return null;
  return (
    <label htmlFor={htmlFor} className="res-label">
      {label}
      {optional && <span className="res-label__optional"> (optional)</span>}
      {required && <span aria-hidden="true"> *</span>}
    </label>
  );
}

function Messages({ id, error, helperText }) {
  if (error) {
    return (
      <p id={id} className="res-error-text" role="alert">
        <Icon name="warning" size={13} />
        {error}
      </p>
    );
  }
  if (helperText) {
    return (
      <p id={id} className="res-helper-text">
        {helperText}
      </p>
    );
  }
  return null;
}

/**
 * Text input with label, helper/error text (linked via aria-describedby),
 * optional icons and a built-in show/hide toggle for type="password".
 */
export const Input = ({
  label,
  error,
  helperText,
  leftIcon,
  rightIcon,
  className = '',
  groupClassName = '',
  id,
  type = 'text',
  optional,
  required,
  ...props
}) => {
  const autoId = useId();
  const inputId = id || autoId;
  const msgId = `${inputId}-msg`;
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === 'password';
  const hasRight = Boolean(rightIcon) || isPassword;

  return (
    <div className={`res-form-group ${groupClassName}`.trim()}>
      <Label htmlFor={inputId} label={label} optional={optional} required={required} />
      <div className="res-field">
        {leftIcon && (
          <span className="res-field__icon">
            <Icon name={leftIcon} size={16} />
          </span>
        )}
        <input
          id={inputId}
          type={isPassword && revealed ? 'text' : type}
          required={required}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error || helperText ? msgId : undefined}
          className={[
            'res-input-field',
            error ? 'res-input-field--error' : '',
            leftIcon ? 'res-input-field--with-left' : '',
            hasRight ? 'res-input-field--with-right' : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        />
        {isPassword ? (
          <button
            type="button"
            className="res-field__action"
            onClick={() => setRevealed((v) => !v)}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            aria-pressed={revealed}
          >
            <Icon name={revealed ? 'eyeOff' : 'eye'} size={16} />
          </button>
        ) : (
          rightIcon && (
            <span className="res-field__icon res-field__icon--right">
              <Icon name={rightIcon} size={16} />
            </span>
          )
        )}
      </div>
      <Messages id={msgId} error={error} helperText={helperText} />
    </div>
  );
};

export const Textarea = ({ label, error, helperText, id, optional, required, className = '', groupClassName = '', ...props }) => {
  const autoId = useId();
  const fieldId = id || autoId;
  const msgId = `${fieldId}-msg`;
  return (
    <div className={`res-form-group res-form-group--flush ${groupClassName}`.trim()}>
      <Label htmlFor={fieldId} label={label} optional={optional} required={required} />
      <textarea
        id={fieldId}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error || helperText ? msgId : undefined}
        className={`res-textarea ${error ? 'res-input-field--error' : ''} ${className}`.trim()}
        {...props}
      />
      <Messages id={msgId} error={error} helperText={helperText} />
    </div>
  );
};
