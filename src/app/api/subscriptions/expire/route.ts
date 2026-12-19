import { NextResponse } from "next/server";
import { processOutbox } from "@/lib/transfer-runner";
import { expireSubscriptions } from "@/lib/billing/service";

export const dynamic = "force-dynamic";

async function run(request: Request) {
  const secret = process.env.SUBSCRIPTION_CRON_SECRET;
  if (!secret || secret.length < 16) {
    return NextResponse.json(
      { error: "SUBSCRIPTION_CRON_SECRET is not configured (minimum 16 characters)." },
      { status: 503, headers: { "cache-control": "no-store" } }
    );
  }
  const authorization = request.headers.get("authorization");
  const provided =
    authorization?.startsWith("Bearer ") ? authorization.slice(7) : request.headers.get("x-subscription-cron-secret");
  if (provided !== secret) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  const result = await expireSubscriptions();
  const outbox = await processOutbox();
  return NextResponse.json(
    { ok: true, ...result, outbox, at: new Date().toISOString() },
    { headers: { "cache-control": "no-store" } }
  );
}

export const GET = run;
export const POST = run;
