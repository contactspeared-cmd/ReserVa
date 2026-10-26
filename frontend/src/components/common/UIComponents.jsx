import { Icon } from './Icons';

export function Logo({ compact = false }) {
  return (
    <div className="logo">
      <span className="logo-mark">
        <img src="/wmsu-seal.png" alt="WMSU seal" />
      </span>
      {!compact && (
        <span>
          WMSU <span>ReserVa</span>
        </span>
      )}
    </div>
  );
}

export function Button({
  children,
  variant = "primary",
  icon,
  disabled,
  onClick,
  type = "button",
  className = ""
}) {
  return (
    <button
      type={type}
      className={`button button-${variant} ${className}`}
      disabled={disabled}
      onClick={onClick}
    >
      {icon && <Icon name={icon} size={17} />}
      {children}
    </button>
  );
}

export function Badge({ status }) {
  const norm = String(status || "").toLowerCase();
  return (
    <span className={`badge badge-${norm}`}>
      <span />
      {norm ? norm.charAt(0).toUpperCase() + norm.slice(1) : ""}
    </span>
  );
}

export function Field({
  label,
  placeholder,
  type = "text",
  error,
  children,
  defaultValue,
  value,
  onChange,
  name,
  id,
  required
}) {
  return (
    <label className={`field ${error ? "field-error" : ""}`}>
      <span>{label}</span>
      {children ?? (
        <input
          id={id}
          name={name}
          type={type}
          placeholder={placeholder}
          defaultValue={defaultValue}
          value={value}
          onChange={onChange}
          required={required}
        />
      )}
      {error && <small>{error}</small>}
    </label>
  );
}

export function SelectField({
  label,
  options = [],
  defaultValue,
  value,
  onChange,
  name,
  id
}) {
  return (
    <Field label={label}>
      <select
        id={id}
        name={name}
        defaultValue={defaultValue}
        value={value}
        onChange={onChange}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function PageHead({ eyebrow, title, description, action }) {
  return (
    <div className="page-head">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

export function Search({ placeholder, value, onChange }) {
  return (
    <div className="search">
      <Icon name="search" size={18} />
      <input
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
      />
    </div>
  );
}

export function Modal({ title, subtitle, children, close, wide = false }) {
  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <section
        className={`modal ${wide ? "modal-wide" : ""}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-handle" />
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-button" onClick={close} type="button">
            <Icon name="x" size={18} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export function Toast({ text, error = false }) {
  return (
    <div className={`toast ${error ? "toast-error" : ""}`}>
      <span>
        <Icon name={error ? "x" : "check"} size={16} />
      </span>
      <div>
        <strong>{error ? "Something went wrong" : "Success"}</strong>
        <small>{text}</small>
      </div>
    </div>
  );
}

export function EmptyState({ title, text, action, onClick }) {
  return (
    <div className="empty-state">
      <span>
        <Icon name="parking" size={28} />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
      {action && <Button onClick={onClick}>{action}</Button>}
    </div>
  );
}

export function StatCard({ label, value, icon, tone = "blue" }) {
  return (
    <article className={`stat-card stat-${tone}`}>
      <span className="stat-icon">
        <Icon name={icon} />
      </span>
      <div>
        <strong>{value}</strong>
        <p>{label}</p>
      </div>
    </article>
  );
}
