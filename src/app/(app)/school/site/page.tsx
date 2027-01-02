import { notFound } from "next/navigation";
import { Role, SiteLevel } from "@prisma/client";
import {
  createSiteNews,
  deleteGalleryPhoto,
  deleteSiteNews,
  updateSchoolSite,
  uploadGalleryPhotos,
} from "@/app/actions";
import { AreaBadge } from "@/components/AreaBadge";
import { Alert, Button, Card, EmptyState, Field, PageHeader, inputClass } from "@/components/ui";
import { requireRoles } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireScope, schoolIdFor } from "@/lib/scope";
import { ensureSiteContent } from "@/lib/site-data";
import { siteBaseUrl, sitePath } from "@/lib/site";

export const dynamic = "force-dynamic";

/**
 * No-code editor for a school's automatically generated public website.
 * Every read and write is tied to the schoolId in the session.
 */
export default async function SchoolSiteEditorPage() {
  const scope = await requireScope();
  requireRoles(scope, [Role.SCHOOL_ADMIN]);
  const schoolId = schoolIdFor(scope);

  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { name: true },
  });
  if (!school) notFound();

  const base = await ensureSiteContent(SiteLevel.SCHOOL, schoolId, school.name);
  const site = await prisma.siteContent.findUnique({
    where: { id: base.id },
    include: {
      news: { orderBy: { createdAt: "desc" } },
      photos: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!site) notFound();

  const publicUrl = `${siteBaseUrl()}${sitePath(site.level, site.slug)}`;

  return (
    <>
      <PageHeader
        emoji="🌐"
        title="My public website"
        subtitle={`${school.name} - live for everyone, no login needed`}
        action={<AreaBadge compact />}
      />

      <Card tint="mint">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-xl font-black text-ink">🎉 Your website is already live</h2>
            <p className="mt-1 text-sm font-semibold text-ink/60">
              It was created automatically with your school. Share this address with parents:
            </p>
            <a
              href={sitePath(site.level, site.slug)}
              target="_blank"
              rel="noreferrer"
              className="mt-2 block break-all rounded-2xl bg-white px-4 py-3 text-sm font-black text-grape underline decoration-2 underline-offset-2"
            >
              {publicUrl}
            </a>
          </div>
          <a
            href={sitePath(site.level, site.slug)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink/10 bg-ink px-5 py-3 font-extrabold text-white shadow-pop transition hover:-translate-y-0.5"
          >
            👀 Open my website
          </a>
        </div>
      </Card>

      <Card className="mt-6" tint="white">
        <h2 className="text-xl font-black text-ink">✏️ Edit your website</h2>
        <p className="mt-1 text-sm font-semibold text-ink/60">
          Upload your logo and photos, choose your school colours, and write your own welcome message.
          No coding needed.
        </p>

        <form action={updateSchoolSite} className="mt-6 grid gap-5 sm:grid-cols-2">
          <Field label="Website address" htmlFor="site-slug">
            <div className="flex items-center gap-2">
              <span className="shrink-0 rounded-2xl bg-cream px-3 py-3 text-sm font-black text-ink/60">/s/</span>
              <input
                id="site-slug"
                name="slug"
                required
                maxLength={64}
                defaultValue={site.slug}
                className={inputClass}
              />
            </div>
          </Field>

          <Field label="Tagline" htmlFor="site-tagline">
            <input
              id="site-tagline"
              name="tagline"
              maxLength={120}
              defaultValue={site.tagline ?? "Learn - Play - Grow"}
              className={inputClass}
              placeholder="Learn - Play - Grow"
            />
          </Field>

          <Field label="About your school" htmlFor="site-about" className="sm:col-span-2">
            <textarea
              id="site-about"
              name="about"
              rows={5}
              maxLength={4000}
              defaultValue={site.about ?? ""}
              className={inputClass}
              placeholder="Tell families what makes your school special..."
            />
          </Field>

          <Field label="Headteacher's name" htmlFor="site-head-name">
            <input
              id="site-head-name"
              name="headteacherName"
              maxLength={120}
              defaultValue={site.headteacherName ?? ""}
              className={inputClass}
              placeholder="e.g. Mr. Fekpe Davor"
            />
          </Field>

          <Field label="Headteacher's photo" htmlFor="site-head-photo">
            <input
              id="site-head-photo"
              name="headteacherPhoto"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className={inputClass}
            />
          </Field>

          <Field label="Headteacher's message" htmlFor="site-head-message" className="sm:col-span-2">
            <textarea
              id="site-head-message"
              name="headteacherMessage"
              rows={4}
              maxLength={4000}
              defaultValue={site.headteacherMessage ?? ""}
              className={inputClass}
              placeholder="Welcome families to our school..."
            />
          </Field>

          <Field label="School logo" htmlFor="site-logo">
            <input
              id="site-logo"
              name="logo"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className={inputClass}
            />
          </Field>

          <Field label="Hero photo" htmlFor="site-hero">
            <input
              id="site-hero"
              name="heroPhoto"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className={inputClass}
            />
          </Field>

          <Field label="Primary colour" htmlFor="site-primary">
            <input
              id="site-primary"
              name="primaryColor"
              type="color"
              defaultValue={site.primaryColor}
              className="h-14 w-full rounded-2xl border-[3px] border-ink/15 bg-white p-1"
            />
          </Field>

          <Field label="Accent colour" htmlFor="site-accent">
            <input
              id="site-accent"
              name="accentColor"
              type="color"
              defaultValue={site.accentColor}
              className="h-14 w-full rounded-2xl border-[3px] border-ink/15 bg-white p-1"
            />
          </Field>

          <Field label="Contact email" htmlFor="site-email">
            <input
              id="site-email"
              name="contactEmail"
              type="email"
              maxLength={160}
              defaultValue={site.contactEmail ?? ""}
              className={inputClass}
              placeholder="school@jokpe-edu.gov.gh"
            />
          </Field>

          <Field label="Contact phone" htmlFor="site-phone">
            <input
              id="site-phone"
              name="contactPhone"
              maxLength={40}
              defaultValue={site.contactPhone ?? ""}
              className={inputClass}
              placeholder="+233 24 000 0000"
            />
          </Field>

          <Field label="Address / town" htmlFor="site-address" className="sm:col-span-2">
            <input
              id="site-address"
              name="address"
              maxLength={240}
              defaultValue={site.address ?? ""}
              className={inputClass}
              placeholder="e.g. Jokpe Central, Volta Region"
            />
          </Field>

          <div className="sm:col-span-2">
            <Button type="submit" tone="grape" className="w-full text-lg">
              💾 Save my website
            </Button>
          </div>
        </form>
        <p className="mt-3 text-xs font-bold text-ink/50">
          Images must be PNG, JPG, WEBP or GIF and 5 MB or smaller. Leave a file empty to keep the current picture.
        </p>
      </Card>

      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card tint="sunshine">
          <h2 className="text-xl font-black text-ink">🖼️ Gallery photos</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            Add photos of your learners, classroom, sports day and events.
          </p>
          <form action={uploadGalleryPhotos} className="mt-5 space-y-4">
            <Field label="Choose photos (up to 12)" htmlFor="gallery-photos">
              <input
                id="gallery-photos"
                name="photos"
                type="file"
                multiple
                required
                accept="image/png,image/jpeg,image/webp,image/gif"
                className={inputClass}
              />
            </Field>
            <Button type="submit" tone="sunshine" className="w-full text-lg">
              ⬆️ Add photos
            </Button>
          </form>

          {site.photos.length === 0 ? (
            <div className="mt-5">
              <EmptyState emoji="📸" message="No gallery photos yet. Upload the first one!" />
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3">
              {site.photos.map((photo) => (
                <div key={photo.id} className="overflow-hidden rounded-3xl border-[3px] border-ink/10 bg-white shadow-pop">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt={photo.caption ?? "Gallery photo"} className="h-28 w-full object-cover" />
                  <form action={deleteGalleryPhoto} className="p-2">
                    <input type="hidden" name="id" value={photo.id} />
                    <Button type="submit" tone="white" ariaLabel="Remove gallery photo" className="w-full text-sm">
                      🗑️ Remove
                    </Button>
                  </form>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card tint="sky">
          <h2 className="text-xl font-black text-ink">📰 Post news</h2>
          <p className="mt-1 text-sm font-semibold text-ink/60">
            Share good news with parents and the whole community.
          </p>
          <form action={createSiteNews} className="mt-5 space-y-4">
            <Field label="News title" htmlFor="news-title">
              <input
                id="news-title"
                name="title"
                required
                minLength={3}
                maxLength={160}
                className={inputClass}
                placeholder="e.g. Our new library corner is open!"
              />
            </Field>
            <Field label="Emoji" htmlFor="news-emoji">
              <input id="news-emoji" name="emoji" maxLength={8} defaultValue="📰" className={inputClass} />
            </Field>
            <Field label="Story" htmlFor="news-body">
              <textarea
                id="news-body"
                name="body"
                required
                minLength={5}
                maxLength={4000}
                rows={4}
                className={inputClass}
                placeholder="Write the news here..."
              />
            </Field>
            <Field label="Photo (optional)" htmlFor="news-image">
              <input
                id="news-image"
                name="image"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className={inputClass}
              />
            </Field>
            <Button type="submit" tone="sky" className="w-full text-lg">
              📣 Publish news
            </Button>
          </form>

          <div className="mt-6 space-y-3">
            {site.news.length === 0 ? (
              <EmptyState emoji="📰" message="No news posts yet." />
            ) : (
              site.news.map((item) => (
                <div key={item.id} className="rounded-2xl border-2 border-ink/10 bg-white p-4">
                  <p className="font-black text-ink">
                    {item.emoji} {item.title}
                  </p>
                  <p className="mt-1 line-clamp-3 text-sm font-semibold text-ink/65">{item.body}</p>
                  <form action={deleteSiteNews} className="mt-3">
                    <input type="hidden" name="id" value={item.id} />
                    <Button type="submit" tone="white" ariaLabel={`Delete post ${item.title ?? ""}`} className="text-sm">
                      🗑️ Delete post
                    </Button>
                  </form>
                </div>
              ))
            )}
          </div>
        </Card>
      </section>

      <p className="mt-6">
        <Alert kind="info">
          🔒 Only you (the School Admin of {school.name}) can edit this website. Learner names on the
          public leaderboard always show a first name and one initial only.
        </Alert>
      </p>
    </>
  );
}
