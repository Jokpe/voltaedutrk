/**
 * Signed-in page smoke test for the demo accounts.
 *
 * Usage: node scripts/smoke-pages.mjs [baseUrl] [email] [password]
 */
const baseUrl = process.argv[2] ?? "http://localhost:3000";
const email = process.argv[3] ?? "student1@jokpe-edu.gov.gh";
const password = process.argv[4] ?? "Volta123!";

const jar = new Map();

function storeCookies(response) {
  const cookies = typeof response.headers.getSetCookie === "function"
    ? response.headers.getSetCookie()
    : [response.headers.get("set-cookie")].filter(Boolean);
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
  const csrfResponse = await fetch(`${baseUrl}/api/auth/csrf`);
  storeCookies(csrfResponse);
  const { csrfToken } = await csrfResponse.json();
  const response = await fetch(`${baseUrl}/api/auth/callback/credentials`, {
    method: "POST",
    redirect: "manual",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      cookie: cookieHeader(),
    },
    body: new URLSearchParams({
      csrfToken,
      email,
      password,
      callbackUrl: `${baseUrl}/dashboard`,
      json: "true",
    }),
  });
  storeCookies(response);
}

async function main() {
  await login();

  const paths = [
    "/dashboard",
    "/learning/resources",
    "/learning/games",
    "/learning/games/daily",
    "/learning/games/memory",
    "/learning/games/spelling",
    "/learning/games/science",
  ];

  let failed = false;
  for (const path of paths) {
    const response = await fetch(`${baseUrl}${path}`, {
      redirect: "manual",
      headers: { cookie: cookieHeader() },
    });
    const ok = response.status === 200;
    if (!ok) failed = true;
    console.log(`${ok ? "OK  " : "FAIL"} ${response.status} ${path}`);
  }

  if (failed) process.exit(1);
}

main().catch((error) => {
  console.error("PAGE SMOKE ERROR:", error);
  process.exit(1);
});
