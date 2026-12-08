/**
 * Client-safe rules for the Developer Resource Hub.
 *
 * No Prisma imports live here, so the browser quiz builder can import the
 * same labels, class bands and upload limits that the server action enforces.
 */

export const RESOURCE_KINDS = ["AUDIO", "VIDEO", "PDF", "PHOTO", "QUIZ", "LINK"] as const;
export type ResourceKindKey = (typeof RESOURCE_KINDS)[number];

const MB = 1024 * 1024;

export type ResourceKindMeta = {
  label: string;
  emoji: string;
  accept: string;
  mime: string[];
  maxBytes: number;
  helper: string;
};

export const RESOURCE_KIND_META: Record<ResourceKindKey, ResourceKindMeta> = {
  AUDIO: {
    label: "Audio",
    emoji: "🎧",
    accept: "audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,audio/aac",
    mime: [
      "audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/ogg",
      "audio/mp4", "audio/x-m4a", "audio/aac",
    ],
    maxBytes: 25 * MB,
    helper: "MP3 or WAV, up to 25 MB.",
  },
  VIDEO: {
    label: "Video",
    emoji: "🎬",
    accept: "video/mp4,video/webm,video/quicktime",
    mime: ["video/mp4", "video/webm", "video/quicktime"],
    maxBytes: 120 * MB,
    helper: "MP4, WEBM or MOV, up to 120 MB.",
  },
  PDF: {
    label: "PDF",
    emoji: "📄",
    accept: "application/pdf",
    mime: ["application/pdf"],
    maxBytes: 25 * MB,
    helper: "A PDF worksheet or notes file, up to 25 MB.",
  },
  PHOTO: {
    label: "Photo",
    emoji: "🖼️",
    accept: "image/png,image/jpeg,image/webp,image/gif",
    mime: ["image/png", "image/jpeg", "image/webp", "image/gif"],
    maxBytes: 10 * MB,
    helper: "PNG, JPG, WEBP or GIF, up to 10 MB.",
  },
  QUIZ: {
    label: "Quiz",
    emoji: "🧠",
    accept: "",
    mime: [],
    maxBytes: 0,
    helper: "Build a multiple-choice quiz with your own questions.",
  },
  LINK: {
    label: "Link",
    emoji: "🔗",
    accept: "",
    mime: [],
    maxBytes: 0,
    helper: "Paste a safe https:// learning link.",
  },
};

export const CLASS_BANDS = ["KG", "PRIMARY", "JHS", "SHS"] as const;
export type ClassBandKey = (typeof CLASS_BANDS)[number];

export const CLASS_BAND_META: Record<
  ClassBandKey,
  { label: string; emoji: string; description: string }
> = {
  KG: { label: "KG", emoji: "🧸", description: "Kindergarten · KG 1–2" },
  PRIMARY: { label: "Primary", emoji: "✏️", description: "Primary · Basic 1–6" },
  JHS: { label: "JHS", emoji: "📗", description: "Junior High · JHS 1–3" },
  SHS: { label: "SHS", emoji: "🎓", description: "Senior High · SHS 1–3" },
};

export function isResourceKind(value: string): value is ResourceKindKey {
  return (RESOURCE_KINDS as readonly string[]).includes(value);
}

export function isClassBand(value: string): value is ClassBandKey {
  return (CLASS_BANDS as readonly string[]).includes(value);
}

/** "KG 1" → KG, "Basic 3" → PRIMARY, "JHS 2" → JHS, "SHS 1" → SHS. */
export function bandFromClassLevel(level: string): ClassBandKey | null {
  const value = level.trim().toUpperCase();
  if (value.startsWith("KG")) return "KG";
  if (value.startsWith("BASIC") || value.startsWith("PRIMARY")) return "PRIMARY";
  if (value.startsWith("JHS")) return "JHS";
  if (value.startsWith("SHS")) return "SHS";
  return null;
}

/** Human-friendly file size for the developer hub. */
export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MB) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / MB).toFixed(1)} MB`;
}

export function resourceKindMeta(kind: string): ResourceKindMeta {
  return isResourceKind(kind) ? RESOURCE_KIND_META[kind] : RESOURCE_KIND_META.LINK;
}

export function classBandMeta(band: string | null | undefined) {
  if (!band || !isClassBand(band)) return null;
  return CLASS_BAND_META[band];
}
