// One labelled input row (icon box + input). Replaces the repeated <div><label><input> blocks.
export default function Field({ id, name, type = 'text', placeholder, icon, value, onChange, invalid, required, ...rest }) {
  return (
    <div className={invalid ? 'incorrect' : ''}>
      <label htmlFor={id}>{icon}</label>
      <input
        id={id}
        name={name}
        type={type}
        placeholder={required ? `${placeholder} *` : placeholder}
        value={value}
        onChange={onChange}
        required={required}
        {...rest}
      />
    </div>
  )
}

// FA-backed icon components
export const PersonIcon = () => <i className="fa-solid fa-user" aria-hidden="true" />
export const LockIcon   = () => <i className="fa-solid fa-lock" aria-hidden="true" />
export const EmailIcon  = () => <i className="fa-solid fa-envelope" aria-hidden="true" />
export const IdIcon     = () => <i className="fa-solid fa-id-card" aria-hidden="true" />
export const CalendarIcon = () => <i className="fa-solid fa-calendar-days" aria-hidden="true" />
