/**
 * End-to-end login smoke test.
 *
 * Usage: node scripts/smoke-login.mjs [baseUrl] [email] [password]
 */
const baseUrl = process.argv[2] ?? "http://localhost:3000";
const email = process.argv[3] ?? "region@jokpe-edu.gov.gh";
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

async function main() {
  const csrfResponse = await fetch(`${baseUrl}/api/auth/csrf`);
  storeCookies(csrfResponse);
  const { csrfToken } = await csrfResponse.json();

  const body = new URLSearchParams({
    csrfToken,
    email,
    password,
    callbackUrl: `${baseUrl}/dashboard`,
    json: "true",
  });

  const loginResponse = await fetch(`${baseUrl}/api/auth/callback/credentials`, {
    method: "POST",
    redirect: "manual",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      cookie: cookieHeader(),
    },
    body,
  });
  storeCookies(loginResponse);

  const sessionResponse = await fetch(`${baseUrl}/api/auth/session`, {
    headers: { cookie: cookieHeader() },
  });
  const session = await sessionResponse.json();

  if (!session?.user?.email) {
    console.error("LOGIN FAILED");
    console.error("callback status:", loginResponse.status, loginResponse.headers.get("location"));
    console.error("session:", session);
    process.exit(1);
  }

  console.log("LOGIN OK");
  console.log(
    JSON.stringify(
      {
        email: session.user.email,
        name: session.user.name,
        role: session.user.role,
        schoolId: session.user.schoolId,
      },
      null,
      2
    )
  );
}

main().catch((error) => {
  console.error("LOGIN ERROR:", error);
  process.exit(1);
});
