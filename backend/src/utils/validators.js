// Validation rules from the assignment. Each validator returns an error
// message string, or null when the value is valid.

const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

const clean = (value) => (typeof value === 'string' ? value.trim() : '');

const firstError = (checks) => checks.find(Boolean) || null;

const validateName = (name) =>
  name.length >= 20 && name.length <= 60
    ? null
    : 'Name must be between 20 and 60 characters.';

const validateEmail = (email) =>
  email.length <= 255 && EMAIL_PATTERN.test(email)
    ? null
    : 'A valid email address is required.';

const validateAddress = (address) =>
  address.length > 0 && address.length <= 400
    ? null
    : 'Address is required and must be at most 400 characters.';

const validatePassword = (password) => {
  if (typeof password !== 'string') return 'Password is required.';
  if (password.length < 8 || password.length > 16) {
    return 'Password must be 8 to 16 characters long.';
  }
  if (!/[A-Z]/.test(password)) return 'Password must include an uppercase letter.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include a special character.';
  return null;
};

const validateRating = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 5
    ? null
    : 'Rating must be a whole number from 1 to 5.';
};

module.exports = {
  clean,
  firstError,
  validateName,
  validateEmail,
  validateAddress,
  validatePassword,
  validateRating,
};
