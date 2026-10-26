// Pure validation helpers: each returns { messages: string[], invalid: { fieldName: true } }

const isEmpty = (v) => v == null || String(v).trim() === ''

export function validateSignup({ firstName, middleInitial, lastName, email, idNumber, dobMonth, dobDay, dobYear, password, repeatPassword }) {
  const messages = []
  const invalid = {}

  if (isEmpty(firstName)) {
    messages.push('First name is required')
    invalid.firstName = true
  }
  // middleInitial is optional — no validation required
  if (isEmpty(lastName)) {
    messages.push('Last name is required')
    invalid.lastName = true
  }
  if (isEmpty(email)) {
    messages.push('E-mail is required')
    invalid.email = true
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    messages.push('Please enter a valid e-mail address')
    invalid.email = true
  }
  if (isEmpty(idNumber)) {
    messages.push('ID number is required')
    invalid.idNumber = true
  }
  if (isEmpty(dobMonth) || isEmpty(dobDay) || isEmpty(dobYear)) {
    messages.push('Date of birth is required')
    if (isEmpty(dobMonth)) invalid.dobMonth = true
    if (isEmpty(dobDay))   invalid.dobDay = true
    if (isEmpty(dobYear))  invalid.dobYear = true
  }
  if (isEmpty(password)) {
    messages.push('Password is required')
    invalid.password = true
  } else if (password.length < 8) {
    messages.push('Password must have at least 8 characters')
    invalid.password = true
  }
  if (!isEmpty(password) && password !== repeatPassword) {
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
