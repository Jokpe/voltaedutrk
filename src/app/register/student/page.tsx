import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { Card } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { StudentSelfRegisterForm } from "@/components/StudentSelfRegisterForm";

export const dynamic = "force-dynamic";

export default async function StudentRegisterPage() {
  const [regions, districts, circuits, schools, classes] = await Promise.all([
    prisma.region.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.district.findMany({ select: { id: true, name: true, regionId: true }, orderBy: { name: "asc" } }),
    prisma.circuit.findMany({ select: { id: true, name: true, districtId: true }, orderBy: { name: "asc" } }),
    prisma.school.findMany({ select: { id: true, name: true, circuitId: true }, orderBy: { name: "asc" } }),
    prisma.schoolClass.findMany({ select: { id: true, name: true, schoolId: true, level: true }, orderBy: [{ level: "asc" }, { name: "asc" }] }),
  ]);

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:px-7">
      <nav className="flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2" aria-label="Jokpe EduTrk home">
          <BrandLogo priority className="h-12 w-auto sm:h-14" />
        </Link>
        <Link href="/login" className="text-sm font-black text-ink/60 underline decoration-sunshine decoration-4 underline-offset-4">
          Log in instead
        </Link>
      </nav>

      <Card tint="mint" className="mx-auto mt-10 max-w-2xl">
        <p className="text-xs font-black uppercase tracking-widest text-mint">Student self-registration</p>
        <h1 className="mt-2 text-3xl font-black text-ink sm:text-4xl">Create your student account</h1>
        <p className="mt-3 text-sm font-semibold leading-relaxed text-ink/65">
          Select your Region, District, Circuit, School and class. Your details will be sent to your school
          administrators for approval before you can sign in.
        </p>
        <div className="mt-6">
          <StudentSelfRegisterForm
            regions={regions}
            districts={districts}
            circuits={circuits}
            schools={schools}
            classes={classes}
          />
        </div>
      </Card>
    </main>
  );
}
