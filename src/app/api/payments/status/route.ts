import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { confirmPayment } from "@/lib/billing/service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Lightweight polling endpoint used by the waiting page. Never exposes another student's payment. */
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ paid: false, message: "Please sign in." }, { status: 401 });
  let body: { reference?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ paid: false, message: "Invalid request." }, { status: 400 });
  }
  const reference = typeof body.reference === "string" ? body.reference : "";
  const payment = await prisma.moMoPayment.findUnique({
    where: { reference },
    select: { userId: true },
  });
  if (!payment || payment.userId !== session.user.id) {
    return NextResponse.json({ paid: false, message: "Unknown payment." }, { status: 404 });
  }
  const result = await confirmPayment(reference);
  return NextResponse.json(result);
}
