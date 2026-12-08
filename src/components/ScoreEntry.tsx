"use client";

import { useState } from "react";
import { saveScore } from "@/app/actions";
import { Button, inputClass } from "@/components/ui";
import { weightedTotal } from "@/lib/school";

/**
 * Classwork 30% + Exam 70%. The total is previewed live in the browser, then
 * the same weighted formula is re-calculated on the server before saving.
 */
export function ScoreEntry({
  studentId,
  subjectId,
  classId,
  term,
  year,
  classwork,
  exam,
  label,
}: {
  studentId: string;
  subjectId: string;
  classId: string;
  term: string;
  year: number;
  classwork: number | null;
  exam: number | null;
  label: string;
}) {
  const [cw, setCw] = useState(classwork === null ? "" : String(classwork));
  const [ex, setEx] = useState(exam === null ? "" : String(exam));
  // A single mark cannot form a weighted total — both are required.
  const hasMarks = cw !== "" && ex !== "";
  const preview = hasMarks ? weightedTotal(Number(cw), Number(ex)) : 0;

  return (
    <form action={saveScore} className="flex flex-col items-start gap-2 sm:flex-row sm:items-center">
      <input type="hidden" name="studentId" value={studentId} />
      <input type="hidden" name="subjectId" value={subjectId} />
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="term" value={term} />
      <input type="hidden" name="year" value={year} />

      <input
        type="number"
        name="classwork"
        min={0}
        max={100}
        step={0.5}
        value={cw}
        onChange={(event) => setCw(event.target.value)}
        placeholder="CW"
        aria-label={`${label} classwork mark`}
        title="Classwork (30%)"
        className={`${inputClass} w-20 px-2 py-2 text-center`}
      />
      <input
        type="number"
        name="exam"
        min={0}
        max={100}
        step={0.5}
        value={ex}
        onChange={(event) => setEx(event.target.value)}
        placeholder="Exam"
        aria-label={`${label} exam mark`}
        title="Exam (70%)"
        className={`${inputClass} w-24 px-2 py-2 text-center`}
      />
      <span
        className={`whitespace-nowrap rounded-full px-2 py-1 text-xs font-black ${
          hasMarks ? "bg-grape/10 text-grape" : "bg-ink/5 text-ink/40"
        }`}
        title="Total = classwork x 30% + exam x 70%"
      >
        {hasMarks ? `${preview}%` : "–"}
      </span>
      <Button type="submit" tone="mint" className="min-h-10 px-3 py-2 text-xs">
        💾 Save
      </Button>
    </form>
  );
}
