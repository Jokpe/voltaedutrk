"use client";

import { useRouter } from "next/navigation";
import { inputClass } from "@/components/ui";
import {
  BASIC_BANDS, BASIC_BAND_META, BASIC_LEVEL_BAND, BASIC_LEVELS, type BasicLevel,
} from "@/lib/curriculum-resources";

export function CurriculumLevelPicker({ level }: { level: BasicLevel }) {
  const router = useRouter();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label htmlFor="ges-resource-level" className="text-sm font-black text-ink/70">
        Class level
      </label>
      <select
        id="ges-resource-level"
        value={level}
        onChange={(event) =>
          router.push(`/learning/resources?level=${encodeURIComponent(event.target.value)}`)
        }
        className={`${inputClass} w-auto min-w-44`}
      >
        {BASIC_BANDS.map((band) => (
          <optgroup key={band} label={`${BASIC_BAND_META[band].emoji} ${BASIC_BAND_META[band].label}`}>
            {BASIC_LEVELS.filter((item) => BASIC_LEVEL_BAND[item] === band).map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
