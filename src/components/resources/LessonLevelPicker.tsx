"use client";

import { useRouter } from "next/navigation";
import { inputClass } from "@/components/ui";
import {
  BASIC_BAND_META, curriculumHref, type BasicLevel,
} from "@/lib/curriculum-resources";

export function LessonLevelPicker({ slug, level }: { slug: string; level: BasicLevel }) {
  const router = useRouter();
  return (
    <div>
      <label htmlFor="lesson-level" className="mb-1.5 block text-xs font-black text-ink/70">
        Switch class level
      </label>
      <select
        id="lesson-level"
        value={level}
        onChange={(event) => router.push(curriculumHref(slug, event.target.value as BasicLevel))}
        className={`${inputClass} w-full`}
      >
        {(Object.keys(BASIC_BAND_META) as (keyof typeof BASIC_BAND_META)[]).flatMap((band) =>
          BASIC_BAND_META[band].levels.map((item) => (
            <option key={item} value={item}>
              {BASIC_BAND_META[band].emoji} {item}
            </option>
          )),
        )}
      </select>
    </div>
  );
}
