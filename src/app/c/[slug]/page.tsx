import { notFound } from "next/navigation";
import { SiteLevel } from "@prisma/client";
import { PublicSite } from "@/components/PublicSite";
import {
  loadLeaderboard,
  loadPublicSite,
  siteAreaName,
  siteCrumbs,
} from "@/lib/site-data";

export const dynamic = "force-dynamic";

/** Public Circuit website, generated automatically at /c/<slug>. */
export default async function CircuitSitePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const site = await loadPublicSite(SiteLevel.CIRCUIT, slug);
  if (!site) notFound();

  const leaderboard = await loadLeaderboard(site);

  return (
    <PublicSite
      site={site}
      areaName={siteAreaName(site)}
      crumbs={siteCrumbs(site)}
      leaderboard={leaderboard}
    />
  );
}
