import { Role } from "@prisma/client";
import { createUser, deleteUser, toggleUserActive } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { ResetPasswordButton } from "@/components/ResetPasswordButton";
import {
  Alert, Button, Card, EmptyState, Field, PageHeader, RoleBadge, Table,
  inputClass, tdClass, thClass,
} from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { ADMIN_ROLES, ROLE_LABEL, assignableRoles, canManage } from "@/lib/roles";
import {
  circuitWhere, classWhere, districtWhere, regionWhere, requireScope, schoolWhere, userWhere,
} from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function PeoplePage() {
  const scope = await requireScope();
  requireRoles(scope, [...ADMIN_ROLES, Role.TEACHER]);

  const canCreate = assignableRoles(scope.role);
  const isAdmin = ADMIN_ROLES.includes(scope.role);

  const [users, regions, districts, circuits, schools, classes, students] = await Promise.all([
    prisma.user.findMany({
      where: userWhere(scope),
      include: {
        region: { select: { name: true } },
        district: { select: { name: true } },
        circuit: { select: { name: true } },
        school: { select: { name: true } },
        class: { select: { name: true } },
      },
      orderBy: [{ role: "asc" }, { name: "asc" }],
      take: 200,
    }),
    scope.role === Role.SUPER_ADMIN
      ? prisma.region.findMany({ where: regionWhere(scope), orderBy: { name: "asc" } })
      : Promise.resolve([]),
    isAdmin && scope.role !== Role.SCHOOL_ADMIN
      ? prisma.district.findMany({ where: districtWhere(scope), orderBy: { name: "asc" } })
      : Promise.resolve([]),
    isAdmin && scope.role !== Role.SCHOOL_ADMIN && scope.role !== Role.CIRCUIT_ADMIN
      ? prisma.circuit.findMany({ where: circuitWhere(scope), orderBy: { name: "asc" } })
      : Promise.resolve([]),
    isAdmin && scope.role !== Role.SCHOOL_ADMIN
      ? prisma.school.findMany({ where: schoolWhere(scope), orderBy: { name: "asc" } })
      : Promise.resolve([]),
    prisma.schoolClass.findMany({ where: classWhere(scope), orderBy: { name: "asc" } }),
    prisma.user.findMany({
      where: { ...userWhere(scope), role: Role.STUDENT },
      select: { id: true, name: true, class: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
  ]);

  const showGeo = isAdmin && scope.role !== Role.SCHOOL_ADMIN;

  return (
    <>
      <PageHeader
        emoji="👥"
        title="People"
        subtitle="Create and manage everyone in your chain — never above you."
        action={<AreaBadge compact />}
      />

      {canCreate.length > 0 && (
        <Card tint="sunshine">
          <h2 className="text-xl font-black text-ink">➕ Add a person</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            You can create: {canCreate.map((role) => ROLE_LABEL[role]).join(", ")}.
          </p>
          <form action={createUser} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Full name" htmlFor="user-name">
              <input id="user-name" name="name" required minLength={2} placeholder="e.g. Emefa Dziwornu" className={inputClass} />
            </Field>
            <Field label="Email address" htmlFor="user-email">
              <input id="user-email" name="email" type="email" required placeholder="name@jokpe-edu.gov.gh" className={inputClass} />
            </Field>
            <Field label="Temporary password" htmlFor="user-password">
              <input id="user-password" name="password" type="text" required minLength={8} defaultValue="Volta123!" className={inputClass} />
            </Field>
            <Field label="Role" htmlFor="user-role">
              <select id="user-role" name="role" required className={inputClass}>
                {canCreate.map((role) => (
                  <option key={role} value={role}>{ROLE_LABEL[role]}</option>
                ))}
              </select>
            </Field>
            <Field label="Emoji avatar" htmlFor="user-emoji">
              <input id="user-emoji" name="emoji" defaultValue="🙂" maxLength={8} className={inputClass} />
            </Field>
            <Field label="Phone (optional)" htmlFor="user-phone">
              <input id="user-phone" name="phone" placeholder="0XX XXX XXXX" className={inputClass} />
            </Field>

            {showGeo && (
              <>
                {scope.role === Role.SUPER_ADMIN && (
                  <Field label="Region" htmlFor="user-region">
                    <select id="user-region" name="regionId" className={inputClass}>
                      <option value="">— inherited —</option>
                      {regions.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)}
                    </select>
                  </Field>
                )}
                {(scope.role === Role.SUPER_ADMIN || scope.role === Role.REGION_ADMIN) && (
                  <Field label="District" htmlFor="user-district">
                    <select id="user-district" name="districtId" className={inputClass}>
                      <option value="">— inherited —</option>
                      {districts.map((district) => <option key={district.id} value={district.id}>{district.name}</option>)}
                    </select>
                  </Field>
                )}
                {([Role.SUPER_ADMIN, Role.REGION_ADMIN, Role.DISTRICT_ADMIN] as Role[]).includes(scope.role) && (
                  <Field label="Circuit" htmlFor="user-circuit">
                    <select id="user-circuit" name="circuitId" className={inputClass}>
                      <option value="">— inherited —</option>
                      {circuits.map((circuit) => <option key={circuit.id} value={circuit.id}>{circuit.name}</option>)}
                    </select>
                  </Field>
                )}
                {scope.role !== Role.SCHOOL_ADMIN && (
                  <Field label="School" htmlFor="user-school">
                    <select id="user-school" name="schoolId" className={inputClass}>
                      <option value="">— inherited —</option>
                      {schools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}
                    </select>
                  </Field>
                )}
              </>
            )}

            {classes.length > 0 && (
              <Field label="Main class (learners)" htmlFor="user-class">
                <select id="user-class" name="classId" className={inputClass}>
                  <option value="">— none —</option>
                  {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </Field>
            )}
            {classes.length > 0 && (
              <div className="sm:col-span-2 lg:col-span-3">
                <p className={ "mb-1.5 text-sm font-extrabold text-ink/80"}>Extra classes for teachers</p>
                <div className="flex flex-wrap gap-2">
                  {classes.map((item) => (
                    <label key={item.id} className="cursor-pointer rounded-2xl border-2 border-ink/10 bg-white px-3 py-2 text-sm font-bold text-ink">
                      <input type="checkbox" name="classIds" value={item.id} className="mr-1 accent-grape" />
                      {item.name}
                    </label>
                  ))}
                </div>
              </div>
            )}
            {students.length > 0 && (
              <div className="sm:col-span-2 lg:col-span-3">
                <p className="mb-1.5 text-sm font-extrabold text-ink/80">Children for a parent account</p>
                <div className="flex flex-wrap gap-2">
                  {students.map((student) => (
                    <label key={student.id} className="cursor-pointer rounded-2xl border-2 border-ink/10 bg-white px-3 py-2 text-sm font-bold text-ink">
                      <input type="checkbox" name="childIds" value={student.id} className="mr-1 accent-mint" />
                      🧒 {student.name} {student.class ? `· ${student.class.name}` : ""}
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div className="sm:col-span-2 lg:col-span-3">
              <Button type="submit" tone="grape" className="w-full text-lg">👥 Create person</Button>
            </div>
          </form>
        </Card>
      )}

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-black text-ink">People you can see ({users.length})</h2>
        {users.length === 0 ? (
          <EmptyState emoji="👥" message="No people in your area yet." />
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={thClass}>Person</th>
                <th className={thClass}>Role</th>
                <th className={thClass}>Area</th>
                <th className={thClass}>Class</th>
                <th className={thClass}>Status</th>
                <th className={thClass}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td className={tdClass}>
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{user.emoji}</span>
                      <div>
                        <p className="font-black">{user.name}</p>
                        <p className="text-xs font-bold text-ink/50">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className={tdClass}><RoleBadge role={user.role} /></td>
                  <td className={tdClass}>
                    <span className="text-xs font-bold text-ink/60">
                      {[user.region?.name, user.district?.name, user.circuit?.name, user.school?.name]
                        .filter(Boolean).join(" › ") || "National"}
                    </span>
                  </td>
                  <td className={tdClass}>{user.class?.name ?? "—"}</td>
                  <td className={tdClass}>
                    <span className={`rounded-full px-3 py-1 text-xs font-black ${user.active ? "bg-mint/20 text-mint" : "bg-bubblegum/20 text-bubblegum"}`}>
                      {user.active ? "✅ Active" : "⛔ Suspended"}
                    </span>
                  </td>
                  <td className={tdClass}>
                    <div className="flex gap-2">
                      {user.active && canManage(scope.role, user.role) && (
                        <ResetPasswordButton userId={user.id} name={user.name} />
                      )}
                      {user.id !== scope.id && (
                        <form action={toggleUserActive}>
                          <input type="hidden" name="id" value={user.id} />
                          <Button type="submit" tone="white" title={user.active ? "Suspend" : "Reinstate"}>
                            {user.active ? "⏸️" : "▶️"}
                          </Button>
                        </form>
                      )}
                      {user.id !== scope.id && (
                        <form action={deleteUser}>
                          <input type="hidden" name="id" value={user.id} />
                          <Button type="submit" tone="white" title="Delete">🗑️</Button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="mt-3">
          <Alert kind="info">
            🔒 You cannot create, edit or delete accounts at your own level or above.
            Use the 🔑 button to create a one-time password reset link for someone below you —
            the link works once and expires after 45 minutes.
          </Alert>
        </div>
      </section>
    </>
  );
}
