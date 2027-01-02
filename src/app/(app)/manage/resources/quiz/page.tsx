import { Role } from "@prisma/client";
import { AreaBadge } from "@/components/AreaBadge";
import { QuizBuilder } from "@/components/QuizBuilder";
import { Alert, PageHeader } from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

/** The Developer's no-code multiple-choice quiz builder. */
export default async function DeveloperQuizPage() {
  const scope = await requireScope();
  requireRoles(scope, [Role.SUPER_ADMIN]);

  // National subject catalog (managed by Super Admin).
  const subjects = await prisma.subject.findMany({
    where: { schoolId: null },
    orderBy: { name: "asc" },
    select: { id: true, name: true, emoji: true },
  });

  return (
    <>
      <PageHeader
        emoji="🧠"
        title="Build a quiz"
        subtitle="Create a playful quiz that every school can play."
        action={<AreaBadge compact />}
      />

      <div className="mb-6">
        <Alert kind="info">
          ✨ Add as many questions as you like (up to 20). Each question has four options and one
          correct answer. Learners see their score straight away.
        </Alert>
      </div>

      <QuizBuilder subjects={subjects} />
    </>
  );
}
