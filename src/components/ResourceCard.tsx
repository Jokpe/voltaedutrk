import { addResourceComment, toggleResourceLike } from "@/app/actions";
import { Button } from "@/components/ui";
import { QuizPlayer } from "@/components/QuizPlayer";
import { classBandMeta, formatBytes, resourceKindMeta } from "@/lib/resources";

export type ResourceCommentData = {
  id: string;
  body: string;
  createdAt: Date;
  user: { name: string; emoji: string };
};

export type ResourceCardData = {
  id: string;
  title: string;
  description: string | null;
  url: string | null;
  emoji: string;
  kind: string;
  band: string | null;
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  subject: { name: string; emoji: string } | null;
  class: { name: string } | null;
  school: { name: string } | null;
  uploadedBy: { name: string; emoji: string };
  likes: { userId: string }[];
  comments: ResourceCommentData[];
  quizQuestions: { id: string; prompt: string; options: unknown; answerIndex: number }[];
  _count: { likes: number; comments: number };
};

function isLocal(url: string | null): boolean {
  return Boolean(url && url.startsWith("/"));
}

export function ResourceCard({
  resource,
  currentUserId,
}: {
  resource: ResourceCardData;
  currentUserId: string;
}) {
  const kind = resourceKindMeta(resource.kind);
  const band = classBandMeta(resource.band);
  const liked = resource.likes.some((like) => like.userId === currentUserId);
  const questions = resource.quizQuestions.map((question) => ({
    id: question.id,
    prompt: question.prompt,
    options: Array.isArray(question.options) ? question.options.map((option) => String(option)) : [],
    answerIndex: question.answerIndex,
  }));

  return (
    <article className="flex flex-col rounded-blob border-[3px] border-ink/10 bg-white p-5 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <span className="text-4xl">{resource.emoji}</span>
        <span className="rounded-full bg-grape/10 px-2.5 py-1 text-xs font-black text-grape">
          {kind.emoji} {kind.label}
        </span>
      </div>

      <h3 className="mt-3 text-lg font-black text-ink">{resource.title}</h3>
      <p className="mt-1 text-sm font-semibold text-ink/65">
        {resource.description || "Tap to open this learning resource."}
      </p>

      <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold text-ink/55">
        {band ? (
          <span className="rounded-full bg-sunshine/30 px-2.5 py-1">
            {band.emoji} {band.label}
          </span>
        ) : (
          <span className="rounded-full bg-mint/20 px-2.5 py-1">🌍 All classes</span>
        )}
        {resource.subject && (
          <span className="rounded-full bg-sky/20 px-2.5 py-1">
            {resource.subject.emoji} {resource.subject.name}
          </span>
        )}
        {resource.class ? (
          <span className="rounded-full bg-cream px-2.5 py-1">🎒 {resource.class.name}</span>
        ) : resource.school ? (
          <span className="rounded-full bg-cream px-2.5 py-1">🏫 {resource.school.name}</span>
        ) : (
          <span className="rounded-full bg-cream px-2.5 py-1">🇬🇭 National</span>
        )}
        {resource.sizeBytes ? (
          <span className="rounded-full bg-cream px-2.5 py-1">{formatBytes(resource.sizeBytes)}</span>
        ) : null}
      </div>

      {resource.kind === "AUDIO" && resource.url && (
        <audio controls preload="none" src={resource.url} className="mt-4 w-full">
          Your browser does not support audio.
        </audio>
      )}

      {resource.kind === "VIDEO" && resource.url && (
        <video controls preload="metadata" src={resource.url} className="mt-4 w-full rounded-2xl border-2 border-ink/10">
          Your browser does not support video.
        </video>
      )}

      {resource.kind === "PHOTO" && resource.url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resource.url}
          alt={resource.title}
          className="mt-4 max-h-64 w-full rounded-2xl border-2 border-ink/10 object-cover"
        />
      )}

      {resource.kind === "QUIZ" && <QuizPlayer questions={questions} />}

      {resource.url && (
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href={resource.url}
            target={isLocal(resource.url) ? undefined : "_blank"}
            rel="noreferrer"
            download={isLocal(resource.url) ? resource.fileName ?? true : undefined}
            className="inline-flex min-h-10 items-center justify-center rounded-2xl border-2 border-ink/10 bg-sunshine px-4 py-2 text-sm font-black text-ink shadow-pop transition hover:-translate-y-0.5"
          >
            ⬇️ Download for offline
          </a>
          <a
            href={resource.url}
            target={isLocal(resource.url) ? undefined : "_blank"}
            rel="noreferrer"
            className="inline-flex min-h-10 items-center justify-center rounded-2xl border-2 border-ink/10 bg-white px-4 py-2 text-sm font-black text-grape transition hover:bg-cream"
          >
            👀 Open / preview
          </a>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-3 border-t-2 border-ink/5 pt-3">
        <form action={toggleResourceLike}>
          <input type="hidden" name="id" value={resource.id} />
          <Button
            type="submit"
            tone={liked ? "bubblegum" : "white"}
            className="min-h-10 px-3 py-2 text-sm"
          >
            {liked ? "❤️" : "🤍"} {resource._count.likes}
          </Button>
        </form>
        <span className="text-xs font-bold text-ink/45">
          💬 {resource._count.comments} - {resource.uploadedBy.emoji} {resource.uploadedBy.name}
        </span>
      </div>

      <div className="mt-3">
        {resource.comments.length > 0 && (
          <ul className="space-y-2">
            {resource.comments.map((comment) => (
              <li key={comment.id} className="rounded-xl bg-cream px-3 py-2 text-sm font-semibold text-ink/70">
                <span className="font-black text-ink">
                  {comment.user.emoji} {comment.user.name}
                </span>{" "}
                {comment.body}
              </li>
            ))}
          </ul>
        )}
        <form action={addResourceComment} className="mt-2 flex gap-2">
          <input type="hidden" name="id" value={resource.id} />
          <input
            name="body"
            required
            minLength={2}
            maxLength={1000}
            placeholder="Write a friendly comment..."
            className="min-w-0 flex-1 rounded-xl border-2 border-ink/10 bg-white px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-grape"
          />
          <Button type="submit" tone="sky" className="min-h-10 shrink-0 px-3 py-2 text-sm">
            💬 Send
          </Button>
        </form>
      </div>
    </article>
  );
}
