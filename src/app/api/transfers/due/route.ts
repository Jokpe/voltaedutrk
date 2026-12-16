import { NextResponse } from "next/server";
import { applyDueTransfers, processOutbox } from "@/lib/transfer-runner";

export const dynamic = "force-dynamic";

/**
 * Applies approved transfers whose term/year boundary has arrived. The app also
 * runs this on every signed-in page, but a production deployment should call
 * this endpoint from a scheduler so boundary-day moves happen even when nobody
 * is signed in.
 *
 * Protect it with TRANSFER_CRON_SECRET (at least 16 characters) and send either
 * `Authorization: Bearer <secret>` or `x-transfer-cron-secret: <secret>`.
 */
async function run(request: Request) {
  const secret = process.env.TRANSFER_CRON_SECRET;
  if (!secret || secret.length < 16) {
    return NextResponse.json(
      { error: "TRANSFER_CRON_SECRET is not configured (minimum 16 characters)." },
      { status: 503, headers: { "cache-control": "no-store" } }
    );
  }

  const authorization = request.headers.get("authorization");
  const provided =
    authorization?.startsWith("Bearer ") ? authorization.slice(7) : request.headers.get("x-transfer-cron-secret");
  if (provided !== secret) {
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401, headers: { "cache-control": "no-store" } }
    );
  }

  const result = await applyDueTransfers();
  const outbox = await processOutbox();
  return NextResponse.json(
    { ok: true, ...result, outbox, at: new Date().toISOString() },
    { headers: { "cache-control": "no-store" } }
  );
}

export const GET = run;
export const POST = run;
