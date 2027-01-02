/**
 * Live integration check for the Control Room subscription switches.
 *
 * Run with the local database and built server running:
 *   npm run db:local   (terminal 1)
 *   npm run build && npm run start   (terminal 2)
 *   npx tsx scripts/verify-subscription-control.ts
 */
import assert from "node:assert/strict";
import { PrismaClient, SubscriptionOverride } from "@prisma/client";

process.env.DATABASE_URL ??=
  "postgresql://volta:volta_dev_password@localhost:5432/volta_edu?schema=public";

const prisma = new PrismaClient();
const base = process.argv[2] ?? "http://localhost:3000";
const password = "Volta123!";

const jar = new Map<string, string>();

function storeCookies(response: Response) {
  const cookies = typeof response.headers.getSetCookie === "function"
    ? response.headers.getSetCookie()
    : [response.headers.get("set-cookie")].filter((value): value is string => Boolean(value));
  for (const cookie of cookies) {
    const [pair] = cookie.split(";");
    const index = pair.indexOf("=");
    if (index > 0) jar.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
  }
}

function cookieHeader() {
  return [...jar.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
}

async function login(email: string) {
  jar.clear();
  const csrfResponse = await fetch(`${base}/api/auth/csrf`);
  storeCookies(csrfResponse);
  const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string };
  const response = await fetch(`${base}/api/auth/callback/credentials`, {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/x-www-form-urlencoded", cookie: cookieHeader() },
    body: new URLSearchParams({
      csrfToken,
      email,
      password,
      callbackUrl: `${base}/dashboard`,
      json: "true",
    }),
  });
  storeCookies(response);
}

async function get(path: string) {
  return fetch(`${base}${path}`, { redirect: "manual", headers: { cookie: cookieHeader() } });
}

async function main() {
  const student = await prisma.user.findUnique({ where: { email: "student1@jokpe-edu.gov.gh" } });
  assert.ok(student, "Demo student must be seeded.");

  await login("student1@jokpe-edu.gov.gh");
  const arcade = await get("/learning/games");
  assert.equal(arcade.status, 307, "Without a pass the Arcade redirects.");
  assert.match(arcade.headers.get("location") ?? "", /\/subscribe/, "Redirect goes to /subscribe.");

  await prisma.subscriptionControl.upsert({
    where: { key: "GLOBAL" },
    create: { key: "GLOBAL", forceEnabled: true, reason: "Integration check" },
    update: { forceEnabled: true, reason: "Integration check" },
  });
  const onForAll = await get("/learning/games");
  assert.equal(onForAll.status, 200, "Global ON unlocks the Arcade for every student.");
  const onSubscribe = await get("/subscribe");
  assert.match(await onSubscribe.text(), /No payment is needed/, "The subscribe page explains the developer switch.");
  console.log("✅ Global ON: every student can enter the Arcade without paying.");

  await prisma.subscriptionControl.update({
    where: { key: "GLOBAL" },
    data: { forceEnabled: false },
  });
  const offForAll = await get("/learning/games");
  assert.equal(offForAll.status, 307, "Global OFF blocks the Arcade even for paid passes.");
  const offSubscribe = await get("/subscribe");
  assert.match(await offSubscribe.text(), /turned subscriptions off/, "The subscribe page explains the OFF switch.");
  console.log("✅ Global OFF: the Arcade is blocked and /subscribe shows no payment form.");

  await prisma.studentSubscriptionOverride.upsert({
    where: { userId: student.id },
    create: { userId: student.id, override: SubscriptionOverride.FORCE_ON, reason: "Integration check" },
    update: { override: SubscriptionOverride.FORCE_ON, reason: "Integration check" },
  });
  const exemptOn = await get("/learning/games");
  assert.equal(exemptOn.status, 200, "A per-student ON override beats global OFF.");
  console.log("✅ Per-student ON: overrides global OFF.");

  await prisma.subscriptionControl.update({
    where: { key: "GLOBAL" },
    data: { forceEnabled: true },
  });
  await prisma.studentSubscriptionOverride.update({
    where: { userId: student.id },
    data: { override: SubscriptionOverride.FORCE_OFF },
  });
  const exemptOff = await get("/learning/games");
  assert.equal(exemptOff.status, 307, "A per-student OFF override beats global ON.");
  console.log("✅ Per-student OFF: overrides global ON.");

  await login("super@jokpe-edu.gov.gh");
  const control = await get("/manage/control");
  assert.equal(control.status, 200, "Super Admin can open the Control Room.");
  const html = await control.text();
  assert.match(html, /Subscription switches/, "Control Room shows the subscription section.");
  assert.match(html, /Turn OFF for all/, "Control Room offers the global OFF switch.");
  assert.match(html, /Individual students/, "Control Room offers per-student switches.");
  assert.match(html, /student1@jokpe-edu\.gov\.gh/, "Control Room lists students.");
  console.log("✅ Control Room: global and per-student switches render for the Developer.");
}

main()
  .catch((error) => {
    console.error("❌ Subscription control check failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.studentSubscriptionOverride.deleteMany({ where: { reason: "Integration check" } });
    await prisma.subscriptionControl.deleteMany({ where: { reason: "Integration check" } });
    await prisma.$disconnect();
  });
