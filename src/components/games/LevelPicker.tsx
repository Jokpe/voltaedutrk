"use client";

import { useRouter } from "next/navigation";
import { GAME_BANDS, GAME_BAND_META, GAME_BAND_LEVELS } from "@/lib/game-bands";
import { inputClass } from "@/components/ui";

export function LevelPicker({ level }: { level: string }) {
  const router = useRouter();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label htmlFor="arcade-level" className="text-sm font-black text-ink/70">
        Class level
      </label>
      <select
        id="arcade-level"
        value={level}
        onChange={(event) => router.push(`/learning/games?level=${encodeURIComponent(event.target.value)}`)}
        className={`${inputClass} w-auto min-w-44`}
      >
        {GAME_BANDS.map((band: (typeof GAME_BANDS)[number]) => (
          <optgroup key={band} label={`${GAME_BAND_META[band].emoji} ${GAME_BAND_META[band].label}`}>
            {GAME_BAND_LEVELS[band].map((item) => (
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
