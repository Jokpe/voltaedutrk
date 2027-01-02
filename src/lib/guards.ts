import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { ROLE_LEVEL } from "@/lib/roles";
import type { Scope } from "@/lib/scope";

/** Redirects a page visitor whose role is not in `allowed`. */
export function requireRoles(scope: Scope, allowed: Role[]): void {
  if (!allowed.includes(scope.role)) redirect("/dashboard");
}

/** Redirects anyone below the required level (lower number = more power). */
export function requireAtMost(scope: Scope, maxLevel: number): void {
  if (ROLE_LEVEL[scope.role] > maxLevel) redirect("/dashboard");
}

/** Throws inside server actions instead of redirecting. */
export function assertRoles(scope: Scope, allowed: Role[]): void {
  if (!allowed.includes(scope.role)) throw new Error("🚫 You are not allowed to do that.");
}
