/**
 * Signed-in smoke test for the Jokpe EduTrk rebrand.
 *
 * Checks the login page, public websites, Control Room and tenant boundary
 * against a running dev server.
 *
 * Usage: node scripts/smoke-rebrand.mjs [baseUrl] [password]
 */
const baseUrl = process.argv[2] ?? "http://localhost:3000";
const password = process.argv[3] ?? "Volta123!";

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

async function login(email) {
  jar.clear();
  const csrfResponse = await fetch(`${baseUrl}/api/auth/csrf`);
  storeCookies(csrfResponse);
  const { csrfToken } = await csrfResponse.json();
  const response = await fetch(`${baseUrl}/api/auth/callback/credentials`, {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/x-www-form-urlencoded", cookie: cookieHeader() },
    body: new URLSearchParams({ csrfToken, email, password, callbackUrl: `${baseUrl}/dashboard`, json: "true" }),
  });
  storeCookies(response);
}

async function get(path, auth = false) {
  const response = await fetch(`${baseUrl}${path}`, {
    redirect: "manual",
    headers: auth ? { cookie: cookieHeader() } : {},
  });
  const text = await response.text();
  return { status: response.status, text };
}

const checks = [];
function check(name, ok, detail = "") {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

const loginPage = await get("/login");
check("Login page 200", loginPage.status === 200, String(loginPage.status));
check(
  "Login brand is the Jokpe EduTrk logo",
  loginPage.text.includes("jokpe-logo") && loginPage.text.includes("Jokpe EduTrk")
);
const demoHidden = process.env.SMOKE_DEMO_HIDDEN === "true";
if (demoHidden) {
  const homePage = await get("/");
  check("Home page hides the demo password in production", !homePage.text.includes(password));
  check("Login hides demo credentials in production", !loginPage.text.includes("region@jokpe-edu.gov.gh"));
} else {
  check("Login shows the Jokpe demo email", loginPage.text.includes("region@jokpe-edu.gov.gh"));
  check("Login keeps the demo password", loginPage.text.includes(password));
}

for (const path of ["/r/volta", "/d/jokpe-municipal", "/c/jokpe-central", "/s/jokpe-model-school"]) {
  const page = await get(path);
  check(`Public site ${path}`, page.status === 200, String(page.status));
  if (path === "/s/jokpe-model-school") {
    check(
      "School site uses Jokpe names",
      page.text.includes("Jokpe Model School") && page.text.includes("Fekpe Davor")
    );
    check("School site uses the Jokpe logo", page.text.includes("/brand/jokpe-logo.png"));
  }
}

await login("super@jokpe-edu.gov.gh");
const control = await get("/manage/control", true);
check("Super Admin Control Room 200", control.status === 200, String(control.status));
for (const marker of [
  "Jokpe EduTrk reactor is online",
  "Most active region",
  "Highest-performing school",
  "Suspend",
  "National broadcast",
  "Waiting room",
  "Every invite link",
]) {
  check(`Control Room marker: ${marker}`, control.text.includes(marker));
}
check("Control Room has no old VOLTA EDU brand", !control.text.includes("VOLTA EDU"));

await login("region@jokpe-edu.gov.gh");
const blocked = await get("/manage/control", true);
check("Region Admin blocked from Control Room", blocked.status === 403, String(blocked.status));
check("403 page uses Jokpe EduTrk brand", blocked.text.includes("JOKPE EDUTRK"));

const failed = checks.filter((item) => !item.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed.`);
if (failed.length) process.exit(1);
