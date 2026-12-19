"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { selfRegisterStudent } from "@/app/register-actions";
import { Alert, Button, Field, inputClass } from "@/components/ui";

type Opt = { id: string; name: string };
type ClassOpt = Opt & { level: string };

async function loadOptions(type: string, parentId: string) {
  const res = await fetch(`/api/register/options?type=${encodeURIComponent(type)}&parentId=${encodeURIComponent(parentId)}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Could not load options.");
  return (await res.json()) as Array<{ id: string; name: string; level?: string }>;
}

export function StudentSelfRegisterForm(props: { regions: Opt[] }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const [regionId, setRegionId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [circuitId, setCircuitId] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [classId, setClassId] = useState("");

  const [districts, setDistricts] = useState<Opt[]>([]);
  const [circuits, setCircuits] = useState<Opt[]>([]);
  const [schools, setSchools] = useState<Opt[]>([]);
  const [classes, setClasses] = useState<ClassOpt[]>([]);

  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingCircuits, setLoadingCircuits] = useState(false);
  const [loadingSchools, setLoadingSchools] = useState(false);
  const [loadingClasses, setLoadingClasses] = useState(false);

  useEffect(() => {
    setDistrictId(""); setCircuitId(""); setSchoolId(""); setClassId("");
    setDistricts([]); setCircuits([]); setSchools([]); setClasses([]);
    if (!regionId) return;
    let cancelled = false;
    setLoadingDistricts(true);
    loadOptions("districts", regionId)
      .then((rows) => { if (!cancelled) setDistricts(rows.map((r) => ({ id: r.id, name: r.name }))); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load districts."); })
      .finally(() => { if (!cancelled) setLoadingDistricts(false); });
    return () => { cancelled = true; };
  }, [regionId]);

  useEffect(() => {
    setCircuitId(""); setSchoolId(""); setClassId("");
    setCircuits([]); setSchools([]); setClasses([]);
    if (!districtId) return;
    let cancelled = false;
    setLoadingCircuits(true);
    loadOptions("circuits", districtId)
      .then((rows) => { if (!cancelled) setCircuits(rows.map((r) => ({ id: r.id, name: r.name }))); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load circuits."); })
      .finally(() => { if (!cancelled) setLoadingCircuits(false); });
    return () => { cancelled = true; };
  }, [districtId]);

  useEffect(() => {
    setSchoolId(""); setClassId("");
    setSchools([]); setClasses([]);
    if (!circuitId) return;
    let cancelled = false;
    setLoadingSchools(true);
    loadOptions("schools", circuitId)
      .then((rows) => { if (!cancelled) setSchools(rows.map((r) => ({ id: r.id, name: r.name }))); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load schools."); })
      .finally(() => { if (!cancelled) setLoadingSchools(false); });
    return () => { cancelled = true; };
  }, [circuitId]);

  useEffect(() => {
    setClassId("");
    setClasses([]);
    if (!schoolId) return;
    let cancelled = false;
    setLoadingClasses(true);
    loadOptions("classes", schoolId)
      .then((rows) => { if (!cancelled) setClasses(rows.map((r) => ({ id: r.id, name: r.name, level: r.level ?? "" }))); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load classes."); })
      .finally(() => { if (!cancelled) setLoadingClasses(false); });
    return () => { cancelled = true; };
  }, [schoolId]);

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
          <select id="reg-region" name="regionId" required className={inputClass} value={regionId} onChange={(e) => { setError(""); setRegionId(e.target.value); }}>
            <option value="">Choose region</option>
            {props.regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </Field>
        <Field label="District" htmlFor="reg-district">
          <select id="reg-district" name="districtId" required className={inputClass} value={districtId} disabled={!regionId || loadingDistricts} onChange={(e) => { setError(""); setDistrictId(e.target.value); }}>
            <option value="">{!regionId ? "Choose region first" : loadingDistricts ? "Loading districts..." : "Choose district"}</option>
            {districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="Circuit" htmlFor="reg-circuit">
          <select id="reg-circuit" name="circuitId" required className={inputClass} value={circuitId} disabled={!districtId || loadingCircuits} onChange={(e) => { setError(""); setCircuitId(e.target.value); }}>
            <option value="">{!districtId ? "Choose district first" : loadingCircuits ? "Loading circuits..." : "Choose circuit"}</option>
            {circuits.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="School" htmlFor="reg-school">
          <select id="reg-school" name="schoolId" required className={inputClass} value={schoolId} disabled={!circuitId || loadingSchools} onChange={(e) => { setError(""); setSchoolId(e.target.value); }}>
            <option value="">{!circuitId ? "Choose circuit first" : loadingSchools ? "Loading schools..." : "Choose school"}</option>
            {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
      </div>

      <Field label="Class" htmlFor="reg-class">
        <select id="reg-class" name="classId" required className={inputClass} value={classId} disabled={!schoolId || loadingClasses} onChange={(e) => { setError(""); setClassId(e.target.value); }}>
          <option value="">{!schoolId ? "Choose school first" : loadingClasses ? "Loading classes..." : "Choose your class"}</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name} ? {c.level}</option>)}
        </select>
      </Field>

      {error && <Alert kind="error">{error}</Alert>}

      <Button type="submit" tone="grape" className="w-full text-lg" disabled={pending}>
        {pending ? "Creating account..." : "Create my student account"}
      </Button>
      <p className="text-center text-xs font-bold text-ink/45">
        Your account will be inactive until your school/admin approves it.
      </p>
    </form>
  );
}
