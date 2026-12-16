import { z } from "zod";

/**
 * Shared password policy. At least three of four character classes keeps the
 * documented demo password (`Volta123!`) valid while rejecting weak choices
 * such as `password` and `12345678`.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export function passwordStrength(value: string): number {
  return [
    /[a-z]/.test(value),
    /[A-Z]/.test(value),
    /\d/.test(value),
    /[^A-Za-z0-9]/.test(value),
  ].filter(Boolean).length;
}

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, `Use ${PASSWORD_MAX_LENGTH} characters or fewer.`)
  .refine(
    (value) => passwordStrength(value) >= 3,
    "Use at least three of: lowercase, uppercase, number, symbol."
  );

export function passwordError(value: string): string | null {
  const result = passwordSchema.safeParse(value);
  return result.success ? null : result.error.issues[0]?.message ?? "Choose a stronger password.";
}
