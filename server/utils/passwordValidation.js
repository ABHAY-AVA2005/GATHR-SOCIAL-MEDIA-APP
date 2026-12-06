// Enforces shared password complexity requirements across account registration and password reset.
// Centralizes the regex rules and user-facing validation message to prevent policy drift.
// Enforces consistent password complexity rules across registration and password-reset endpoints.
// Centralizing the regex check prevents client/server validation drift on account credentials.
export const PASSWORD_REQUIREMENTS_MESSAGE =
  "Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character (!@#$%^&*).";

export const isStrongPassword = (password) =>
  typeof password === "string" &&
  password.length >= 8 &&
  /[A-Z]/.test(password) &&
  /[a-z]/.test(password) &&
  /[0-9]/.test(password) &&
  /[!@#$%^&*]/.test(password);
