/**
 * Live check that Control Room buttons actually execute their Server Actions.
 *
 * Run with the local database and built server running:
 * npm run db:local (terminal 1)
 * npm run build && npm run start (terminal 2)
 * npx tsx scripts/verify-control-buttons.ts
 */
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";

process.env.DATABASE_URL ??=
  "postgresql://volta:volta_dev_password@localhost:5432/volta_edu?schema=public";

const prisma = new PrismaClient();
const base = process.argv[2] ?? "http://localhost:3000";
const password = "Volta123!";
const reason = "Control button check";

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

function decode(value: string) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

/** Finds the hidden Server Action fields for the form containing `marker`. */
function hiddenFields(html: string, marker: string): Array<[string, string]> {
  const forms = html.match(/<form\b[^>]*>[\s\S]*<\/form>/g) ?? [];
  const form = forms.find((candidate) => candidate.includes(marker));
  assert.ok(form, `Could not find the form containing ${marker}.`);
  const fields: Array<[string, string]> = [];
  for (const match of form.matchAll(/<input\b[^>]*type="hidden"[^>]*>/g)) {
    const name = match[0].match(/\bname="([^"]+)"/)?.[1];
    const value = match[0].match(/\bvalue="([^"]*)"/)?.[1] ?? "";
    if (name) fields.push([decode(name), decode(value)]);
  }
  assert.ok(
    fields.some(([name]) => name.startsWith("$ACTION_")),
    `Form containing ${marker} has no Server Action fields.`
  );
  return fields;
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

async function submit(marker: string, fields: Record<string, string>) {
  const page = await fetch(`${base}/manage/control`, { headers: { cookie: cookieHeader() } });
  assert.equal(page.status, 200, "Control Room must load.");
  const html = await page.text();
  const body = new FormData();
  for (const [name, value] of hiddenFields(html, marker)) body.append(name, value);
  for (const [name, value] of Object.entries(fields)) {
    body.delete(name);
    body.append(name, value);
  }
  const response = await fetch(`${base}/manage/control`, {
    method: "POST",
    redirect: "manual",
    headers: { cookie: cookieHeader() },
    body,
  });
  assert.ok(response.status < 400, `Server Action POST failed with HTTP ${response.status}.`);
  return html;
}

async function main() {
  const student = await prisma.user.findUnique({ where: { email: "student1@jokpe-edu.gov.gh" } });
  assert.ok(student, "Demo student must be seeded.");

  await login("super@jokpe-edu.gov.gh");
  const initial = await fetch(`${base}/manage/control`, { headers: { cookie: cookieHeader() } });
  assert.equal(initial.status, 200, "Super Admin can open the Control Room.");
  const html = await initial.text();
  assert.ok(!html.includes("fonts.googleapis.com"), "No external font CDN blocking page load.");
  assert.ok(
    html.length < 1_500_000,
    `Control Room HTML must stay light for mobile buttons (got ${html.length} bytes).`
  );
  console.log(`OK Control Room payload: ${(html.length / 1024).toFixed(0)} KB (was ~25 MB)`);

  // Global ON button
  await submit('value="ALL_ON"', { mode: "ALL_ON", reason });
  let global = await prisma.subscriptionControl.findUnique({ where: { key: "GLOBAL" } });
  assert.ok(global, "Subscription control row missing after ON.");
  assert.equal(global.forceEnabled, true, "Turn ON for all button updated the database.");
  console.log("OK Button: Turn ON for all -> subscription_control.forceEnabled = true");

  // Global OFF button
  await submit('value="ALL_OFF"', { mode: "ALL_OFF", reason });
  global = await prisma.subscriptionControl.findUnique({ where: { key: "GLOBAL" } });
  assert.ok(global, "Subscription control row missing after OFF.");
  assert.equal(global.forceEnabled, false, "Turn OFF for all button updated the database.");
  console.log("OK Button: Turn OFF for all -> subscription_control.forceEnabled = false");

  // Individual student ON button
  await submit('value="FORCE_ON"', {
    userId: student.id,
    override: "FORCE_ON",
    reason,
  });
  let override = await prisma.studentSubscriptionOverride.findUnique({ where: { userId: student.id } });
  assert.ok(override, "Override row missing after ON.");
  assert.equal(override.override, "FORCE_ON", "Individual ON button updated the database.");
  console.log("OK Button: Individual ON -> student_subscription_overrides = FORCE_ON");

  // Individual student OFF button
  await submit('value="FORCE_OFF"', {
    userId: student.id,
    override: "FORCE_OFF",
    reason,
  });
  override = await prisma.studentSubscriptionOverride.findUnique({ where: { userId: student.id } });
  assert.ok(override, "Override row missing after OFF.");
  assert.equal(override.override, "FORCE_OFF", "Individual OFF button updated the database.");
  console.log("OK Button: Individual OFF -> student_subscription_overrides = FORCE_OFF");

  // Individual student Reset button
  await submit('value="NONE"', {
    userId: student.id,
    override: "NONE",
    reason,
  });
  override = await prisma.studentSubscriptionOverride.findUnique({ where: { userId: student.id } });
  assert.equal(override, null, "Individual Reset button removed the override row.");
  console.log("OK Button: Individual Reset -> override cleared");

  // Back to paid passes button
  await submit('value="NORMAL"', { mode: "NORMAL", reason });
  const control = await prisma.subscriptionControl.findUnique({ where: { key: "GLOBAL" } });
  assert.ok(control, "Subscription control row missing.");
  assert.equal(control.forceEnabled, null, "Back to paid passes button restored normal mode.");
  console.log("OK Button: Back to paid passes -> subscription_control.forceEnabled = null");

  // Suspension bay: search for a school via GET form, then suspend/restore it.
  const school = await prisma.school.findFirst({
    where: { name: { startsWith: "Jokpe School Complex" }, suspendedAt: null },
    orderBy: { name: "asc" },
  });
  assert.ok(school, "A canonical Jokpe School Complex must be seeded.");
  const searched = await fetch(
    `${base}/manage/control?areaQuery=${encodeURIComponent(school.code)}`,
    { headers: { cookie: cookieHeader() } }
  );
  assert.equal(searched.status, 200, "Area search loads.");
  const searchedHtml = await searched.text();
  assert.ok(
    searchedHtml.includes(`name="id" value="${school.id}"`),
    "Searching by school code surfaces its suspension form."
  );
  console.log(`OK Suspension bay search: found ${school.code}`);

  const suspendForm = async (marker: string, fields: Record<string, string>) => {
    const body = new FormData();
    for (const [name, value] of hiddenFields(searchedHtml, marker)) body.append(name, value);
    for (const [name, value] of Object.entries(fields)) {
      body.delete(name);
      body.append(name, value);
    }
    const response = await fetch(`${base}/manage/control`, {
      method: "POST",
      redirect: "manual",
      headers: { cookie: cookieHeader() },
      body,
    });
    assert.ok(response.status < 400, `Suspension action failed with HTTP ${response.status}.`);
  };

  await suspendForm('value="suspend"', {
    level: "SCHOOL",
    id: school.id,
    action: "suspend",
    reason,
  });
  let fresh = await prisma.school.findUnique({ where: { id: school.id } });
  assert.ok(fresh?.suspendedAt, "Suspend button paused the school.");
  console.log("OK Button: Suspend school -> suspendedAt set");

  const restoredHtml = await (
    await fetch(`${base}/manage/control?areaQuery=${encodeURIComponent(school.code)}`, {
      headers: { cookie: cookieHeader() },
    })
  ).text();
  const restoreBody = new FormData();
  for (const [name, value] of hiddenFields(restoredHtml, 'value="restore"')) {
    restoreBody.append(name, value);
  }
  for (const [name, value] of Object.entries({
    level: "SCHOOL",
    id: school.id,
    action: "restore",
  })) {
    restoreBody.delete(name);
    restoreBody.append(name, value);
  }
  const restored = await fetch(`${base}/manage/control`, {
    method: "POST",
    redirect: "manual",
    headers: { cookie: cookieHeader() },
    body: restoreBody,
  });
  assert.ok(restored.status < 400, "Restore action failed.");
  fresh = await prisma.school.findUnique({ where: { id: school.id } });
  assert.equal(fresh?.suspendedAt, null, "Restore button unpaused the school.");
  console.log("OK Button: Restore school -> suspendedAt cleared");

  const audits = await prisma.auditLog.count({
    where: { action: { in: ["SET_GLOBAL_SUBSCRIPTION", "SET_STUDENT_SUBSCRIPTION"] }, summary: { contains: reason } },
  });
  assert.ok(audits >= 6, "All six subscription button clicks were audited.");
  console.log(`OK Audit log: ${audits} Control Room actions recorded (append-only).`);
}

main()
  .catch((error) => {
    console.error("X Control Room button check failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    // audit_log is append-only by database trigger; only clean mutable rows.
    await prisma.studentSubscriptionOverride.deleteMany({ where: { reason } });
    await prisma.subscriptionControl.deleteMany({ where: { reason } });
    await prisma.$disconnect();
  });
