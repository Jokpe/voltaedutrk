/**
 * Live integration check for PROMPT 7 suspension enforcement.
 *
 * Run with the local database and dev server running:
 *   npm run db:local   (terminal 1)
 *   npm run dev        (terminal 2)
 *   npx tsx scripts/verify-suspension.ts
 */
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

process.env.DATABASE_URL ??=
  "postgresql://volta:volta_dev_password@localhost:5432/volta_edu?schema=public";

const prisma = new PrismaClient();
const base = process.argv[2] ?? "http://localhost:3000";
const email = "region@jokpe-edu.gov.gh";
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

async function login() {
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

async function session() {
  const response = await fetch(`${base}/api/auth/session`, { headers: { cookie: cookieHeader() } });
  return (await response.json()) as { user?: { email?: string } };
}

async function main() {
  const region = await prisma.region.findUnique({ where: { code: "VOL" } });
  assert.ok(region, "Volta Region must be seeded.");
  assert.equal(region.suspendedAt, null, "Start with an active Volta Region.");

  await login();
  assert.equal((await session()).user?.email, email, "Demo login must work first.");

  const before = await fetch(`${base}/dashboard`, {
    redirect: "manual",
    headers: { cookie: cookieHeader() },
  });
  assert.equal(before.status, 200, "An active region admin can open the dashboard.");

  try {
    await prisma.region.update({
      where: { id: region.id },
      data: { suspendedAt: new Date(), suspendedReason: "Control Room smoke test" },
    });

    const during = await fetch(`${base}/dashboard`, {
      redirect: "manual",
      headers: { cookie: cookieHeader() },
    });
    assert.equal(during.status, 307, "A suspension blocks the next page load.");
    assert.match(during.headers.get("location") ?? "", /\/suspended/, "Redirect goes to the explanation page.");

    const notice = await fetch(`${base}/suspended`, { headers: { cookie: cookieHeader() } });
    assert.equal(notice.status, 200);
    const html = await notice.text();
    assert.match(html, /Volta Region is suspended/, "The page names the suspended area.");
    assert.match(html, /Control Room smoke test/, "The page shows the reason.");

    await login();
    assert.equal((await session()).user, undefined, "Suspended users cannot sign in again.");

    console.log("✅ Suspension: an existing session is blocked, /suspended explains why, and login is refused.");
  } finally {
    await prisma.region.update({
      where: { id: region.id },
      data: { suspendedAt: null, suspendedReason: null },
    });
  }

  await login();
  const after = await fetch(`${base}/dashboard`, {
    redirect: "manual",
    headers: { cookie: cookieHeader() },
  });
  assert.equal(after.status, 200, "Restoring the region lets the admin back in.");
  console.log("✅ Restoration: the region admin can use the platform again.");
}

main()
  .catch((error) => {
    console.error("❌ Suspension check failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
