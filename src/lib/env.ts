/**
 * Runtime environment guards. Nothing here is imported at module scope by the
 * Edge middleware: the checks run on the first request so a build without
 * secrets still succeeds, while a production server without them fails closed.
 */

const DEV_AUTH_SECRET = "jokpe-edutrk-development-secret-change-me";
const MIN_AUTH_SECRET_LENGTH = 32;

function validSecret(value: string | undefined | null): value is string {
  if (!value) return false;
  const secret = value.trim();
  return secret.length >= MIN_AUTH_SECRET_LENGTH && secret !== DEV_AUTH_SECRET;
}

/** The configured secret, or undefined when the deployment is misconfigured. */
export function configuredAuthSecret(): string | undefined {
  const secret = process.env.NEXTAUTH_SECRET?.trim();
  return validSecret(secret) ? secret : undefined;
}

/** NextAuth needs a value while Next builds; production requests get a hard failure. */
export function nextAuthSecret(): string | undefined {
  const configured = configuredAuthSecret();
  if (configured) return configured;
  return process.env.NODE_ENV === "production" ? undefined : DEV_AUTH_SECRET;
}

/** Call from request handlers so a missing secret never silently downgrades auth. */
export function assertAuthSecret(): string {
  const configured = configuredAuthSecret();
  if (!configured) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        `NEXTAUTH_SECRET must be set to a unique value of at least ${MIN_AUTH_SECRET_LENGTH} characters.`
      );
    }
    return DEV_AUTH_SECRET;
  }
  return configured;
}

/** Public app base URL. Never derived from a request header: that enables link poisoning. */
export function appBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.NEXTAUTH_URL?.trim() || "";
  if (raw) {
    const base = raw.replace(/\/+$/, "");
    if (process.env.NODE_ENV === "production" && !/^https:\/\//i.test(base)) {
      throw new Error("NEXT_PUBLIC_APP_URL must use https in production.");
    }
    return base;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Set NEXT_PUBLIC_APP_URL or NEXTAUTH_URL before serving password reset links.");
  }
  return "http://localhost:3000";
}
