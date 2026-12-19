import { notFound, redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { PaymentWait } from "@/components/billing/PaymentWait";
import { prisma } from "@/lib/prisma";
import { networkLabel } from "@/lib/billing/config";
import { requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function WaitingPage({ params }: { params: Promise<{ reference: string }> }) {
  const scope = await requireScope();
  if (scope.role !== Role.STUDENT) redirect("/dashboard");
  const { reference } = await params;
  const payment = await prisma.moMoPayment.findUnique({ where: { reference }, select: { userId: true, network: true } });
  if (!payment || payment.userId !== scope.id) notFound();
  return <PaymentWait reference={reference} networkLabel={networkLabel(payment.network)} />;
}
