import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { evaluateAccess } from "@/lib/access";
import { assertAuthSecret } from "@/lib/env";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** A real HTTP 403 with a friendly, on-brand page — not a silent redirect. */
function forbidden(reason: string): NextResponse {
  const safeReason = escapeHtml(reason);
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Access blocked · JOKPE EDUTRK</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@700;900&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body { margin:0; min-height:100vh; display:grid; place-items:center; padding:24px;
      font-family:Nunito, "Trebuchet MS", system-ui, sans-serif; color:#2b1b3d;
      background:linear-gradient(135deg,#fff7d6 0%,#d9f6ea 45%,#dcefff 100%); }
    .card { width:min(560px,100%); background:#fff; border:4px solid #2b1b3d; border-radius:36px;
      padding:36px 28px; text-align:center; box-shadow:8px 8px 0 #2b1b3d; }
    .emoji { font-size:76px; line-height:1; }
    h1 { font-size:clamp(28px,6vw,44px); font-weight:900; margin:16px 0 8px; }
    p { font-size:17px; font-weight:700; line-height:1.6; color:#5a4a6b; margin:0 0 20px; }
    code { background:#fff1b8; padding:3px 8px; border-radius:10px; font-weight:900; }
    a { display:inline-block; text-decoration:none; font-weight:900; font-size:18px; color:#fff;
      background:#7b3ff2; border:3px solid #2b1b3d; border-radius:20px; padding:14px 26px;
      box-shadow:4px 4px 0 #2b1b3d; }
    a:active { transform:translate(3px,3px); box-shadow:1px 1px 0 #2b1b3d; }
    .brand { margin-top:24px; font-size:13px; font-weight:900; letter-spacing:.08em; color:#7b3ff2; }
    .logo { display:block; width:min(240px,80%); height:auto; margin:0 auto 18px; border-radius:16px; }
  </style>
</head>
<body>
  <main class="card">
    <img class="logo" src="/brand/jokpe-logo-print.png" alt="Jokpe EduTrk" width="720" height="480" />
    <div class="emoji" aria-hidden="true">🚫</div>
    <h1>403 · Area blocked!</h1>
    <p>That data belongs to a different part of the GES family tree.<br />You can only open your own area.</p>
    <p><code>${safeReason}</code></p>
    <a href="/dashboard">← Back to my dashboard</a>
    <div class="brand">JOKPE EDUTRK · Learn Together, Beyond Your School 🇬🇭</div>
  </main>
</body>
</html>`;

  return new NextResponse(html, {
    status: 403,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-jokpe-edutrk-guard": "403",
    },
  });
}

export async function middleware(req: NextRequest) {
  // In production a missing/weak secret throws here, so no route is served
  // with an unverifiable session. Development keeps the documented demo secret.
  const secret = assertAuthSecret();
  const token = await getToken({ req, secret });
  const decision = evaluateAccess({
    pathname: req.nextUrl.pathname,
    searchParams: Object.fromEntries(req.nextUrl.searchParams.entries()),
    token: token
      ? {
          role: token.role,
          regionId: token.regionId,
          districtId: token.districtId,
          circuitId: token.circuitId,
          schoolId: token.schoolId,
        }
      : null,
  });

  if (decision.allowed) return NextResponse.next();

  if (decision.status === 401) {
    const login = new URL("/login", req.url);
    login.searchParams.set(
      "callbackUrl",
      `${req.nextUrl.pathname}${req.nextUrl.search}`
    );
    return NextResponse.redirect(login);
  }

  return forbidden(decision.reason);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/suspended/:path*",
    "/pending-approval/:path*",
    "/register/:path*",
    "/invites/:path*",
    "/join/:path*",
    "/manage/:path*",
    "/school/:path*",
    "/site/:path*",
    "/r/:path*",
    "/d/:path*",
    "/c/:path*",
    "/s/:path*",
    "/teaching/:path*",
    "/learning/:path*",
    "/announcements/:path*",
    "/profile/:path*",
    "/mfa/:path*",
    "/subscribe/:path*",
    "/audit/:path*",
    "/transfers/:path*",
  ],
};
