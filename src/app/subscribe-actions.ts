"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getOptionalScope } from "@/lib/scope";
import { assertRoles } from "@/lib/guards";
import { initiatePayment } from "@/lib/billing/service";

async function studentId(): Promise<string> {
  const scope = await getOptionalScope();
  if (!scope) throw new Error("Please sign in first.");
  assertRoles(scope, [Role.STUDENT]);
  return scope.id;
}

export async function startPayment(formData: FormData): Promise<void> {
  const userId = await studentId();
  const network = formData.get("network");
  const phone = String(formData.get("phone") ?? "");
  const result = await initiatePayment(userId, network, phone);
  revalidatePath("/subscribe");
  if (result.checkoutUrl) redirect(result.checkoutUrl);
  throw new Error(result.message);
}
