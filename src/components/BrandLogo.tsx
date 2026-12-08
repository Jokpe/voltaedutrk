import Image from "next/image";

const BRAND_SOURCES = {
  /** Compact Jokpe EduTrk mark, no tagline — headers and sidebars. */
  primary: "/brand/jokpe-logo.png",
  /** Full lockup with the school tagline — hero and welcome panels. */
  tagline: "/brand/jokpe-logo-tagline.png",
  /** White-background lockup — dark surfaces, PDFs and print. */
  print: "/brand/jokpe-logo-print.png",
} as const;

export type BrandLogoVariant = keyof typeof BRAND_SOURCES;

export const BRAND_LOGO_SRC = BRAND_SOURCES.primary;

export function BrandLogo({
  variant = "primary",
  className = "h-12 w-auto",
  priority = false,
  alt = "Jokpe EduTrk — Learn Together, Beyond Your School",
}: {
  variant?: BrandLogoVariant;
  className?: string;
  priority?: boolean;
  alt?: string;
}) {
  return (
    <Image
      src={BRAND_SOURCES[variant]}
      alt={alt}
      width={720}
      height={480}
      className={className}
      priority={priority}
    />
  );
}
