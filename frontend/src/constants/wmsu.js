export const WMSU_COLLEGES = [
  'College of Engineering',
  'College of Computing Studies',
  'College of Science and Mathematics',
  'College of Liberal Arts',
  'College of Teacher Education',
  'College of Nursing',
  'College of Home Economics',
  'College of Agriculture',
  'College of Forestry and Environmental Studies',
  'College of Law',
  'College of Medicine',
  'College of Architecture',
  'College of Asian and Islamic Studies',
  'College of Criminal Justice Education',
  'College of Public Administration and Development Studies',
  'College of Social Work and Community Development',
  'College of Sports Science and Physical Education',
  'Administration / Staff',
];

export const WMSU_COLLEGE_OPTIONS = [
  { value: '', label: 'Select College / Department' },
  ...WMSU_COLLEGES.map((college) => ({ value: college, label: college })),
];

export const NAME_SUFFIX_OPTIONS = [
  { value: '', label: 'None' },
  { value: 'Jr.', label: 'Jr.' },
  { value: 'Sr.', label: 'Sr.' },
  { value: 'II', label: 'II' },
  { value: 'III', label: 'III' },
  { value: 'IV', label: 'IV' },
  { value: 'V', label: 'V' },
];

export const WMSU_EMAIL_REGEX = /^[^\s@]+@wmsu\.edu\.ph$/i;
export const PH_MOBILE_REGEX = /^09\d{9}$/;

export function getPasswordChecks(password = '') {
  return [
    { key: 'length', label: 'At least 8 characters', met: password.length >= 8 },
    { key: 'upper', label: '1 uppercase letter (A-Z)', met: /[A-Z]/.test(password) },
    { key: 'lower', label: '1 lowercase letter (a-z)', met: /[a-z]/.test(password) },
    { key: 'number', label: '1 number (0-9)', met: /\d/.test(password) },
    { key: 'special', label: '1 special character (!@#$...)', met: /[^A-Za-z0-9]/.test(password) },
  ];
}

export function isStrongPassword(password = '') {
  return getPasswordChecks(password).every((rule) => rule.met);
}
