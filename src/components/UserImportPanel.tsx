"use client";

import { useActionState, useState } from "react";
import { importUsers } from "@/app/user-import-actions";
import { labelClass, inputClass } from "@/components/ui";
import {
  initialImportState, USER_IMPORT_COLUMNS, USER_IMPORT_TEMPLATE,
} from "@/lib/user-import";

/** Bulk account creation with an explicit dry run and all-or-nothing commit. */
export function UserImportPanel() {
  const [state, formAction, pending] = useActionState(importUsers, initialImportState);
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState("");

  async function chooseFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 512 * 1024) {
      setCsv("");
      setFileName("File is larger than 512 KB.");
      return;
    }
    setCsv(await file.text());
    setFileName(file.name);
  }

  return (
    <section className="mt-10 rounded-3xl border-[3px] border-ink/10 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-ink">📥 Import accounts from CSV</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            Dry run first. Nothing is created until you review the rows and commit.
          </p>
        </div>
        <a
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(USER_IMPORT_TEMPLATE)}`}
          download="jokpe-edutrk-users-template.csv"
          className="rounded-2xl border-[3px] border-ink/10 bg-cream px-4 py-2 text-sm font-black text-ink"
        >
          ⬇️ Template
        </a>
      </div>

      <form action={formAction} className="mt-5 space-y-4">
        <input type="hidden" name="csv" value={csv} />
        <div>
          <label className={labelClass} htmlFor="import-file">CSV file</label>
          <input
            id="import-file"
            type="file"
            accept=".csv,text/csv"
            className={inputClass}
            onChange={(event) => chooseFile(event.target.files?.[0])}
          />
          {fileName && <p className="mt-1 text-xs font-bold text-ink/50">{fileName}</p>}
        </div>
        <div>
          <label className={labelClass} htmlFor="import-csv">Or paste CSV</label>
          <textarea
            id="import-csv"
            value={csv}
            onChange={(event) => setCsv(event.target.value)}
            rows={5}
            className={`${inputClass} font-mono text-xs`}
            placeholder={USER_IMPORT_COLUMNS.join(",")}
          />
        </div>
        <p className="text-xs font-bold text-ink/50">
          Columns: {USER_IMPORT_COLUMNS.join(", ")}. Separate multiple class or child IDs with
          a semicolon or pipe. Blank area columns inherit your own area.
        </p>

        {state.message && (
          <p
            role="status"
            aria-live="polite"
            className={`rounded-2xl px-4 py-3 text-sm font-black ${
              state.status === "error"
                ? "bg-bubblegum/15 text-bubblegum"
                : state.status === "done"
                  ? "bg-mint/20 text-mint"
                  : "bg-sunshine/30 text-ink"
            }`}
          >
            {state.message}
          </p>
        )}

        {state.errors.length > 0 && (
          <ul className="list-disc space-y-1 rounded-2xl bg-bubblegum/10 p-4 text-sm font-semibold text-bubblegum">
            {state.errors.map((error) => <li key={error}>{error}</li>)}
          </ul>
        )}

        {state.rows.length > 0 && (
          <div className="overflow-x-auto rounded-2xl border-2 border-ink/10">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream text-xs font-black uppercase text-ink/60">
                <tr>
                  <th className="px-3 py-2">Line</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/5 font-semibold text-ink">
                {state.rows.map((row) => (
                  <tr key={row.line}>
                    <td className="px-3 py-2">{row.line}</td>
                    <td className="px-3 py-2">{row.name}</td>
                    <td className="px-3 py-2">{row.email}</td>
                    <td className="px-3 py-2">{row.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            name="mode"
            value="preview"
            disabled={pending || csv.trim() === ""}
            className="rounded-2xl border-[3px] border-ink/10 bg-sunshine px-5 py-2 text-sm font-black text-ink disabled:opacity-50"
          >
            {pending ? "Working..." : "1. Dry run"}
          </button>
          <button
            type="submit"
            name="mode"
            value="commit"
            disabled={pending || state.status !== "ready"}
            className="rounded-2xl border-[3px] border-ink/10 bg-grape px-5 py-2 text-sm font-black text-white disabled:opacity-50"
          >
            2. Commit {state.status === "ready" ? state.count : ""}
          </button>
        </div>
      </form>
    </section>
  );
}
