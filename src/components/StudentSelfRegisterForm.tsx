"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { selfRegisterStudent } from "@/app/register-actions";
import { Alert, Button, Field, inputClass } from "@/components/ui";

type Opt = { id: string; name: string };
type District = Opt & { regionId: string };
type Circuit = Opt & { districtId: string };
type School = Opt & { circuitId: string };
type ClassOpt = Opt & { schoolId: string; level: string };

export function StudentSelfRegisterForm(props: {
  regions: Opt[];
  districts: District[];
  circuits: Circuit[];
  schools: School[];
  classes: ClassOpt[];
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [regionId, setRegionId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [circuitId, setCircuitId] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [classId, setClassId] = useState("");

  const districts = useMemo(() => props.districts.filter((d) => d.regionId === regionId), [props.districts, regionId]);
  const circuits = useMemo(() => props.circuits.filter((c) => c.districtId === districtId), [props.circuits, districtId]);
  const schools = useMemo(() => props.schools.filter((s) => s.circuitId === circuitId), [props.schools, circuitId]);
  const classes = useMemo(() => props.classes.filter((c) => c.schoolId === schoolId), [props.classes, schoolId]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError("");
    startTransition(async () => {
      const result = await selfRegisterStudent(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDone(true);
    });
  }

  if (done) {
    return (
      <div className="space-y-4">
        <Alert kind="success">
          Your account was created and is waiting for approval. An administrator at your school (or district/circuit/region) will review it.
        </Alert>
        <p className="text-sm font-semibold text-ink/70">
          After approval you can log in with the email and password you chose.
        </p>
        <Link href="/login" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-grape px-5 py-3 text-sm font-extrabold text-white">
          Go to login
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Full name" htmlFor="reg-name">
        <input id="reg-name" name="name" required minLength={2} maxLength={80} placeholder="e.g. Ama Mensah" className={inputClass} />
      </Field>
      <Field label="Email address" htmlFor="reg-email">
        <input id="reg-email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={inputClass} />
      </Field>
      <Field label="Phone (optional)" htmlFor="reg-phone">
        <input id="reg-phone" name="phone" placeholder="0XX XXX XXXX" className={inputClass} />
      </Field>
      <Field label="Password" htmlFor="reg-password">
        <input id="reg-password" name="password" type="password" required autoComplete="new-password" minLength={8} className={inputClass} />
      </Field>
      <p className="text-xs font-bold text-ink/45">Use at least 8 characters with a mix of letters, numbers or symbols.</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Region" htmlFor="reg-region">
          <select id="reg-region" name="regionId" required className={inputClass} value={regionId} onChange={(e) => { setRegionId(e.target.value); setDistrictId(""); setCircuitId(""); setSchoolId(""); setClassId(""); }}>
            <option value="">Choose region?</option>
            {props.regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </Field>
        <Field label="District" htmlFor="reg-district">
          <select id="reg-district" name="districtId" required className={inputClass} value={districtId} disabled={!regionId} onChange={(e) => { setDistrictId(e.target.value); setCircuitId(""); setSchoolId(""); setClassId(""); }}>
            <option value="">{regionId ? "Choose district?" : "Choose region first"}</option>
            {districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="Circuit" htmlFor="reg-circuit">
          <select id="reg-circuit" name="circuitId" required className={inputClass} value={circuitId} disabled={!districtId} onChange={(e) => { setCircuitId(e.target.value); setSchoolId(""); setClassId(""); }}>
            <option value="">{districtId ? "Choose circuit?" : "Choose district first"}</option>
            {circuits.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="School" htmlFor="reg-school">
          <select id="reg-school" name="schoolId" required className={inputClass} value={schoolId} disabled={!circuitId} onChange={(e) => { setSchoolId(e.target.value); setClassId(""); }}>
            <option value="">{circuitId ? "Choose school?" : "Choose circuit first"}</option>
            {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
      </div>

      <Field label="Class" htmlFor="reg-class">
        <select id="reg-class" name="classId" required className={inputClass} value={classId} disabled={!schoolId} onChange={(e) => setClassId(e.target.value)}>
          <option value="">{schoolId ? "Choose your class?" : "Choose school first"}</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name} ? {c.level}</option>)}
        </select>
      </Field>

      {error && <Alert kind="error">{error}</Alert>}

      <Button type="submit" tone="grape" className="w-full text-lg" disabled={pending}>
        {pending ? "Creating account?" : "Create my student account"}
      </Button>
      <p className="text-center text-xs font-bold text-ink/45">
        Your account will be inactive until your school/admin approves it.
      </p>
    </form>
  );
}
