import { NextResponse } from "next/server";
import { MoMoNetwork } from "@prisma/client";
import { handleCallback } from "@/lib/billing/service";
import { isMoMoNetwork } from "@/lib/billing/config";

export const dynamic = "force-dynamic";

async function handler(request: Request, context: { params: Promise<{ network: string }> }) {
  const { network } = await context.params;
  if (!isMoMoNetwork(network)) {
    return NextResponse.json({ error: "Unknown network." }, { status: 404 });
  }
  const result = await handleCallback(network as MoMoNetwork, request);
  return NextResponse.json({ ok: result.ok, message: result.message }, { status: result.status });
}

export const POST = handler;
