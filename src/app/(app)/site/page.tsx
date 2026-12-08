import { redirect } from "next/navigation";
import { ensureSiteForScope } from "@/lib/site-data";
import { sitePath } from "@/lib/site";
import { requireScope } from "@/lib/scope";

export const dynamic = "force-dynamic";

/**
 * Sends an admin straight to their own automatically generated public site.
 * The area id comes from the session, never from the URL.
 */
export default async function MySitePage() {
  const scope = await requireScope();
  const site = await ensureSiteForScope(scope);
  if (!site) redirect("/dashboard");
  redirect(sitePath(site.level, site.slug));
}
