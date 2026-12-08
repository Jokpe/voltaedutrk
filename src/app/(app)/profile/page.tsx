import { updateProfile } from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Button, Card, Field, PageHeader, RoleBadge, StatCard, inputClass } from "@/components/ui";
import { getAreaChain, getAreaLabel } from "@/lib/area";
import { prisma } from "@/lib/prisma";
import { ROLE_LABEL } from "@/lib/roles";
import { classWhere, requireScope, userWhere } from "@/lib/scope";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const scope = await requireScope();
  const [chain, areaLabel, user, peopleCount, classCount] = await Promise.all([
    getAreaChain(scope),
    getAreaLabel(scope),
    prisma.user.findUnique({ where: { id: scope.id } }),
    prisma.user.count({ where: userWhere(scope) }),
    prisma.schoolClass.count({ where: classWhere(scope) }),
  ]);

  return (
    <>
      <PageHeader emoji="😊" title="My profile" subtitle={`${ROLE_LABEL[scope.role]} · ${areaLabel}`} action={<AreaBadge compact />} />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Card tint="sunshine">
          <div className="text-center">
            <span className="mx-auto grid h-28 w-28 place-items-center rounded-blob border-[3px] border-ink/10 bg-white text-6xl shadow-pop">
              {scope.emoji}
            </span>
            <h2 className="mt-4 text-2xl font-black text-ink">{scope.name}</h2>
            <p className="mt-1 text-sm font-bold text-ink/60">{user?.email}</p>
            <div className="mt-3"><RoleBadge role={scope.role} /></div>
          </div>
          <div className="mt-6">
            <p className="text-sm font-extrabold text-ink/60">📍 Your place in the chain</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {chain.length ? chain.map((node) => (
                <span key={node.id} className="rounded-full border-2 border-ink/10 bg-white px-3 py-1.5 text-xs font-black text-ink">
                  {node.emoji} {node.label}
                </span>
              )) : <span className="rounded-full bg-grape/10 px-3 py-1.5 text-xs font-black text-grape">🌐 National</span>}
            </div>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <StatCard emoji="👥" label="People in scope" value={peopleCount} index={0} />
            <StatCard emoji="🎒" label="Classes in scope" value={classCount} index={1} />
          </div>
        </Card>

        <Card tint="white">
          <h2 className="text-xl font-black text-ink">✏️ Edit my details</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">Your role, school and area are managed by an administrator above you.</p>
          <form action={updateProfile} className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Display name" htmlFor="profile-name">
              <input id="profile-name" name="name" required minLength={2} defaultValue={scope.name} className={inputClass} />
            </Field>
            <Field label="Emoji avatar" htmlFor="profile-emoji">
              <input id="profile-emoji" name="emoji" maxLength={8} defaultValue={scope.emoji} className={inputClass} />
            </Field>
            <Field label="Phone" htmlFor="profile-phone">
              <input id="profile-phone" name="phone" defaultValue={user?.phone ?? ""} placeholder="0XX XXX XXXX" className={inputClass} />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" tone="grape" className="w-full text-lg">💾 Save my details</Button>
            </div>
          </form>
          {user?.lastLoginAt && (
            <p className="mt-5 text-xs font-bold text-ink/50">
              Last login: {new Date(user.lastLoginAt).toLocaleString("en-GB")}
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
