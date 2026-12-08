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

/** Public District website, generated automatically at /d/<slug>. */
export default async function DistrictSitePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const site = await loadPublicSite(SiteLevel.DISTRICT, slug);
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
