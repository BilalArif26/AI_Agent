const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(email) {
  const value = (email || "").trim();
  if (!value) return "Email address is required.";
  if (!EMAIL_REGEX.test(value)) return "Please enter a valid email address.";
  return "";
}

export function validatePassword(password, { isSignUp = false } = {}) {
  if (!password) return "Password is required.";
  if (isSignUp && password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (!isSignUp && password.length < 6) {
    return "Password must be at least 6 characters.";
  }
  return "";
}

export function validateFullName(name) {
  const value = (name || "").trim();
  if (!value) return "Full name is required.";
  if (value.length < 2) return "Name must be at least 2 characters.";
  return "";
}
