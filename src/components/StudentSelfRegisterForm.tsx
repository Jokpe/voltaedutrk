"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { selfRegisterStudent } from "@/app/register-actions";
import { Alert, Button, Field, inputClass } from "@/components/ui";
import { classLabel } from "@/lib/school";

type Opt = { id: string; name: string };
type ClassOpt = Opt & { level: string };
type Level = "districts" | "circuits" | "schools" | "classes";

async function loadOptions(type: Level, parentId: string): Promise<Array<Opt & { level?: string }>> {
  const res = await fetch(
    `/api/register/options?type=${encodeURIComponent(type)}&parentId=${encodeURIComponent(parentId)}`,
    { cache: "no-store" },
  );
  const body: unknown = await res.json().catch(() => []);
  if (!res.ok) {
    const message =
      body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : `Could not load ${type}.`;
    throw new Error(message);
  }
  if (!Array.isArray(body)) throw new Error(`Unexpected response while loading ${type}.`);
  return body as Array<Opt & { level?: string }>;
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

  const [loadErrors, setLoadErrors] = useState<Partial<Record<Level, string>>>({});
  const [loading, setLoading] = useState<Partial<Record<Level, boolean>>>({});
  const [retryCounts, setRetryCounts] = useState<Record<Level, number>>({
    districts: 0, circuits: 0, schools: 0, classes: 0,
  });

  const retry = useCallback((level: Level) => {
    setError("");
    setLoadErrors((current) => ({ ...current, [level]: undefined }));
    setRetryCounts((current) => ({ ...current, [level]: current[level] + 1 }));
  }, []);

  useEffect(() => {
    setDistrictId(""); setCircuitId(""); setSchoolId(""); setClassId("");
    setDistricts([]); setCircuits([]); setSchools([]); setClasses([]);
    setLoadErrors({});
    if (!regionId) return;
    let cancelled = false;
    setLoading((current) => ({ ...current, districts: true }));
    loadOptions("districts", regionId)
      .then((rows) => {
        if (cancelled) return;
        setDistricts(rows.map((r) => ({ id: r.id, name: r.name })));
        setLoadErrors((current) => ({ ...current, districts: undefined }));
        setError("");
      })
      .catch((e) => {
        if (!cancelled) setLoadErrors((current) => ({ ...current, districts: e instanceof Error ? e.message : "Could not load districts." }));
      })
      .finally(() => { if (!cancelled) setLoading((current) => ({ ...current, districts: false })); });
    return () => { cancelled = true; };
  }, [regionId, retryCounts.districts]);

  useEffect(() => {
    setCircuitId(""); setSchoolId(""); setClassId("");
    setCircuits([]); setSchools([]); setClasses([]);
    if (!districtId) return;
    let cancelled = false;
    setLoading((current) => ({ ...current, circuits: true }));
    loadOptions("circuits", districtId)
      .then((rows) => {
        if (cancelled) return;
        setCircuits(rows.map((r) => ({ id: r.id, name: r.name })));
        setLoadErrors((current) => ({ ...current, circuits: undefined }));
        setError("");
      })
      .catch((e) => {
        if (!cancelled) setLoadErrors((current) => ({ ...current, circuits: e instanceof Error ? e.message : "Could not load circuits." }));
      })
      .finally(() => { if (!cancelled) setLoading((current) => ({ ...current, circuits: false })); });
    return () => { cancelled = true; };
  }, [districtId, retryCounts.circuits]);

  useEffect(() => {
    setSchoolId(""); setClassId("");
    setSchools([]); setClasses([]);
    if (!circuitId) return;
    let cancelled = false;
    setLoading((current) => ({ ...current, schools: true }));
    loadOptions("schools", circuitId)
      .then((rows) => {
        if (cancelled) return;
        setSchools(rows.map((r) => ({ id: r.id, name: r.name })));
        setLoadErrors((current) => ({ ...current, schools: undefined }));
        setError("");
      })
      .catch((e) => {
        if (!cancelled) setLoadErrors((current) => ({ ...current, schools: e instanceof Error ? e.message : "Could not load schools." }));
      })
      .finally(() => { if (!cancelled) setLoading((current) => ({ ...current, schools: false })); });
    return () => { cancelled = true; };
  }, [circuitId, retryCounts.schools]);

  useEffect(() => {
    setClassId("");
    setClasses([]);
    if (!schoolId) return;
    let cancelled = false;
    setLoading((current) => ({ ...current, classes: true }));
    loadOptions("classes", schoolId)
      .then((rows) => {
        if (cancelled) return;
        setClasses(rows.map((r) => ({ id: r.id, name: r.name, level: r.level ?? "" })));
        setLoadErrors((current) => ({ ...current, classes: undefined }));
        setError("");
      })
      .catch((e) => {
        if (!cancelled) setLoadErrors((current) => ({ ...current, classes: e instanceof Error ? e.message : "Could not load classes." }));
      })
      .finally(() => { if (!cancelled) setLoading((current) => ({ ...current, classes: false })); });
    return () => { cancelled = true; };
  }, [schoolId, retryCounts.classes]);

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

  const failedLevels = (Object.entries(loadErrors) as [Level, string | undefined][])
    .filter(([, message]) => Boolean(message));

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
          <select id="reg-district" name="districtId" required className={inputClass} value={districtId} disabled={!regionId || loading.districts} onChange={(e) => { setError(""); setDistrictId(e.target.value); }}>
            <option value="">
              {!regionId
                ? "Choose region first"
                : loading.districts
                  ? "Loading districts..."
                  : loadErrors.districts
                    ? "Could not load districts"
                    : districts.length === 0
                      ? "No districts found"
                      : `Choose district (${districts.length})`}
            </option>
            {districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="Circuit" htmlFor="reg-circuit">
          <select id="reg-circuit" name="circuitId" required className={inputClass} value={circuitId} disabled={!districtId || loading.circuits} onChange={(e) => { setError(""); setCircuitId(e.target.value); }}>
            <option value="">
              {!districtId
                ? "Choose district first"
                : loading.circuits
                  ? "Loading circuits..."
                  : loadErrors.circuits
                    ? "Could not load circuits"
                    : circuits.length === 0
                      ? "No circuits found"
                      : `Choose circuit (${circuits.length})`}
            </option>
            {circuits.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="School" htmlFor="reg-school">
          <select id="reg-school" name="schoolId" required className={inputClass} value={schoolId} disabled={!circuitId || loading.schools} onChange={(e) => { setError(""); setSchoolId(e.target.value); }}>
            <option value="">
              {!circuitId
                ? "Choose circuit first"
                : loading.schools
                  ? "Loading schools..."
                  : loadErrors.schools
                    ? "Could not load schools"
                    : schools.length === 0
                      ? "No schools registered in this circuit"
                      : `Choose school (${schools.length})`}
            </option>
            {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
      </div>

      <Field label="Class" htmlFor="reg-class">
        <select id="reg-class" name="classId" required className={inputClass} value={classId} disabled={!schoolId || loading.classes} onChange={(e) => { setError(""); setClassId(e.target.value); }}>
          <option value="">
            {!schoolId
              ? "Choose school first"
              : loading.classes
                ? "Loading classes..."
                : loadErrors.classes
                  ? "Could not load classes"
                  : classes.length === 0
                    ? "No classes registered in this school"
                    : `Choose your class (${classes.length})`}
          </option>
          {classes.map((c) => <option key={c.id} value={c.id}>{classLabel(c.name, c.level)}</option>)}
        </select>
      </Field>

      {failedLevels.length > 0 && (
        <Alert kind="error">
          <div className="space-y-2">
            {failedLevels.map(([level, message]) => (
              <p key={level} className="flex flex-wrap items-center justify-between gap-2">
                <span>{message}</span>
                <button
                  type="button"
                  onClick={() => retry(level)}
                  className="rounded-xl border-2 border-ink/20 bg-white px-3 py-1 text-xs font-black text-grape"
                >
                  🔄 Retry {level}
                </button>
              </p>
            ))}
          </div>
        </Alert>
      )}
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
