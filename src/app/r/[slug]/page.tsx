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

/** Public Region website, generated automatically at /r/<slug>. */
export default async function RegionSitePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const site = await loadPublicSite(SiteLevel.REGION, slug);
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
