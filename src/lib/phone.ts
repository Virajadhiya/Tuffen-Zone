/**
 * Pure code-based phone number validation & normalization (no external API calls).
 */

export interface PhoneValidationResult {
  valid: boolean;
  normalized: string;
  formatted: string;
  error?: string;
}

const REPEATED_DIGITS_REGEX = /^(\d)\1{9}$/;
const SEQUENTIAL_PATTERNS = new Set(["1234567890", "0123456789", "9876543210"]);

export function validateAndNormalizePhone(rawInput: string): PhoneValidationResult {
  const trimmed = (rawInput || "").trim();
  if (!trimmed) {
    return {
      valid: false,
      normalized: "",
      formatted: "",
      error: "Please enter your 10-digit mobile number.",
    };
  }

  // Allow only digits, spaces, +, -, (, )
  if (!/^[+\d\s()-]+$/.test(trimmed)) {
    return {
      valid: false,
      normalized: "",
      formatted: "",
      error: "Phone number can only contain digits, spaces, or + prefix.",
    };
  }

  let digits = trimmed.replace(/\D/g, "");

  // Strip common country codes (e.g. +91 / 91 or +1 / 1) or leading 0 when 11-12 digits
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  } else if (digits.length === 11 && digits.startsWith("1")) {
    digits = digits.slice(1);
  }

  if (!/^\d{10}$/.test(digits)) {
    return {
      valid: false,
      normalized: "",
      formatted: "",
      error: "Enter a valid 10-digit mobile number (e.g. 98765 43210).",
    };
  }

  if (REPEATED_DIGITS_REGEX.test(digits) || SEQUENTIAL_PATTERNS.has(digits)) {
    return {
      valid: false,
      normalized: "",
      formatted: "",
      error: "Please enter a genuine 10-digit mobile number.",
    };
  }

  const formatted = `${digits.slice(0, 5)} ${digits.slice(5)}`;
  return {
    valid: true,
    normalized: digits,
    formatted,
  };
}

export function maskPhoneForDisplay(digits: string): string {
  if (!/^\d{10}$/.test(digits)) return digits;
  return `${digits.slice(0, 2)}••• ••${digits.slice(7)}`;
}
