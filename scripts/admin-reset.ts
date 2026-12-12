import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

/**
 * Emergency server-side recovery link.
 *
 * Usage:
 *   npm run admin:reset -- --email super@jokpe-edu.gov.gh
 *   npm run admin:reset -- --email someone@school.edu.gh --base https://app.example.com
 *
 * The command only creates a one-time password-reset link. It never prints,
 * stores or sets a password, and it never exposes the plain token in the DB.
 */

function loadEnvFiles() {
  for (const file of [".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match || line.trimStart().startsWith("#")) continue;
      const [, key, raw] = match;
      if (process.env[key] !== undefined) continue;
      process.env[key] = raw.replace(/^(['"])(.*)\1$/, "$2");
    }
  }
}

function arg(name: string): string | null {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return null;
  return process.argv[index + 1] ?? null;
}

loadEnvFiles();

const prisma = new PrismaClient();
const TTL_MINUTES = 45;

async function main() {
  const email = arg("email")?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: npm run admin:reset -- --email <address> [--base https://your-domain]");
    process.exitCode = 1;
    return;
  }

  const base = (
    arg("base")?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXTAUTH_URL?.trim() ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, role: true, active: true },
  });

  if (!user) {
    console.error(`No account exists for ${email}.`);
    process.exitCode = 1;
    return;
  }

  if (!user.active) {
    console.error(`${email} is suspended. Reinstate the account before creating a reset link.`);
    process.exitCode = 1;
    return;
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token, "utf8").digest("hex");
  const expiresAt = new Date(Date.now() + TTL_MINUTES * 60 * 1000);

  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
    prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } }),
    prisma.auditLog.create({
      data: {
        actorId: null,
        actorName: "CLI recovery",
        action: "PASSWORD_RESET_LINK_CREATED",
        summary: `A CLI emergency reset link was created for ${user.email} (${user.name}).`,
      },
    }),
  ]);

  const url = `${base}/reset-password/${token}`;

  console.log("");
  console.log(`Account : ${user.name} <${user.email}> (${user.role})`);
  console.log(`Expires : ${expiresAt.toISOString()} (${TTL_MINUTES} minutes, single use)`);
  console.log("");
  console.log("One-time reset link:");
  console.log(url);
  console.log("");
  console.log("Hand this to the account owner privately. It cannot be reused.");
}

main()
  .catch((error) => {
    console.error("Reset link failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
