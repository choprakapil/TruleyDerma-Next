import crypto from "crypto";

/**
 * Generates a unique, patient-friendly reference code.
 * Format: TD-YYYY-XXXX (e.g. TD-2026-8921 or TD-2026-K7M2)
 */
export function generateReferenceCode(prefix = "TD") {
  const year = new Date().getFullYear();
  const randomChars = crypto.randomBytes(3).toString("hex").toUpperCase().slice(0, 4);
  return `${prefix}-${year}-${randomChars}`;
}
