export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_PDF_BYTES = 10 * 1024 * 1024;

export function validateEmail(value) {
  if (!value.trim()) return "Email address is required.";
  if (!EMAIL_PATTERN.test(value.trim())) return "Enter a valid email address.";
  return null;
}

// Mirrors the backend rules; the server still validates file content.
export function validatePdfFiles(files) {
  for (const file of files) {
    if (!file.name.toLowerCase().endsWith(".pdf")) return `${file.name} is not a PDF.`;
    if (file.size > MAX_PDF_BYTES) return `${file.name} is larger than 10 MB.`;
  }
  return null;
}

// Django enforces its full password policy; this only catches the obvious.
export function validateNewPassword(value) {
  if (!value) return "Password is required.";
  if (value.length < 8) return "Password must be at least 8 characters.";
  return null;
}
