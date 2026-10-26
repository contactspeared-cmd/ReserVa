// Pure validation helpers: each returns { messages: string[], invalid: { fieldName: true } }

const isEmpty = (v) => v == null || String(v).trim() === ''

// Only letters, spaces, hyphens, and apostrophes (for compound names like O'Brien, Maria-Clara)
const NAME_RE = /^[a-zA-ZÀ-ÿ\s'\-]+$/
// Standard e-mail
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// ID number: digits only (optionally separated by dashes, e.g. 2021-00123)
const ID_RE = /^[\d\-]+$/
// Password strength: at least one uppercase, one lowercase, one digit
const PASS_STRONG_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/

export function validateSignup({ firstName, middleInitial, lastName, email, idNumber, dobMonth, dobDay, dobYear, password, repeatPassword }) {
  const messages = []
  const invalid = {}

  // ── First name ──────────────────────────────────────────
  if (isEmpty(firstName)) {
    messages.push('First name is required')
    invalid.firstName = true
  } else if (!NAME_RE.test(firstName.trim())) {
    messages.push('First name must contain letters only')
    invalid.firstName = true
  }

  // ── Middle initial (optional) ────────────────────────────
  if (!isEmpty(middleInitial) && !NAME_RE.test(middleInitial.trim())) {
    messages.push('Middle initial must contain letters only')
    invalid.middleInitial = true
  }

  // ── Last name ────────────────────────────────────────────
  if (isEmpty(lastName)) {
    messages.push('Last name is required')
    invalid.lastName = true
  } else if (!NAME_RE.test(lastName.trim())) {
    messages.push('Last name must contain letters only')
    invalid.lastName = true
  }

  // ── E-mail ───────────────────────────────────────────────
  if (isEmpty(email)) {
    messages.push('E-mail is required')
    invalid.email = true
  } else if (!EMAIL_RE.test(email.trim())) {
    messages.push('Please enter a valid e-mail address (must include @)')
    invalid.email = true
  }

  // ── ID number ────────────────────────────────────────────
  if (isEmpty(idNumber)) {
    messages.push('ID number is required')
    invalid.idNumber = true
  } else if (!ID_RE.test(idNumber.trim())) {
    messages.push('ID number must contain numbers only')
    invalid.idNumber = true
  }

  // ── Date of birth ────────────────────────────────────────
  if (isEmpty(dobMonth) || isEmpty(dobDay) || isEmpty(dobYear)) {
    messages.push('Date of birth is required')
    if (isEmpty(dobMonth)) invalid.dobMonth = true
    if (isEmpty(dobDay))   invalid.dobDay = true
    if (isEmpty(dobYear))  invalid.dobYear = true
  } else {
    // Validate the date is real (e.g. Feb 30 doesn't exist)
    const d = new Date(`${dobYear}-${dobMonth}-${dobDay}`)
    if (isNaN(d.getTime()) || d.getMonth() + 1 !== parseInt(dobMonth, 10)) {
      messages.push('Please enter a valid date of birth')
      invalid.dobMonth = true; invalid.dobDay = true; invalid.dobYear = true
    } else {
      // Must be at least 13 years old
      const today = new Date()
      const age = today.getFullYear() - d.getFullYear() -
        (today < new Date(today.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0)
      if (age < 13) {
        messages.push('You must be at least 13 years old to register')
        invalid.dobMonth = true; invalid.dobDay = true; invalid.dobYear = true
      }
    }
  }

  // ── Password ─────────────────────────────────────────────
  if (isEmpty(password)) {
    messages.push('Password is required')
    invalid.password = true
  } else if (password.length < 8) {
    messages.push('Password must be at least 8 characters')
    invalid.password = true
  } else if (!PASS_STRONG_RE.test(password)) {
    messages.push('Password must include an uppercase letter, a lowercase letter, and a number')
    invalid.password = true
  }

  // ── Confirm password ─────────────────────────────────────
  if (!isEmpty(password) && !invalid.password && password !== repeatPassword) {
    messages.push('Passwords do not match')
    invalid.password = true
    invalid.repeatPassword = true
  }

  return { messages, invalid }
}

export function validateLogin({ email, password }) {
  const messages = []
  const invalid = {}

  if (isEmpty(email)) {
    messages.push('E-mail is required')
    invalid.email = true
  }
  if (isEmpty(password)) {
    messages.push('Password is required')
    invalid.password = true
  }

  return { messages, invalid }
}
