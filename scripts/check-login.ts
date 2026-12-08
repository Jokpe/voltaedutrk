import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("DATABASE_URL:", process.env.DATABASE_URL?.replace(/:[^:@/]+@/, ":****@"));
  const count = await prisma.user.count();
  console.log("users:", count);
  const user = await prisma.user.findUnique({
    where: { email: "region@jokpe-edu.gov.gh" },
    select: { id: true, email: true, role: true, active: true, passwordHash: true },
  });
  console.log("demo user:", user ? { ...user, passwordHash: user.passwordHash.slice(0, 12) + "..." } : null);
  if (user) {
    console.log("password Volta123! matches:", await bcrypt.compare("Volta123!", user.passwordHash));
  }
}

main()
  .catch((error) => {
    console.error("DB ERROR:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
