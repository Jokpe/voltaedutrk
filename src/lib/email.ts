/**
 * Tiny, dependency-free email sender.
 *
 * Two providers are supported:
 *   1. Resend  — set RESEND_API_KEY (and optionally MAIL_FROM).
 *   2. A custom HTTPS webhook — set EMAIL_WEBHOOK_URL (and optionally
 *      EMAIL_WEBHOOK_TOKEN). The webhook receives JSON:
 *      { to, from, subject, text, html }.
 *
 * When neither is configured, email is simply unavailable. Password resets
 * still work through the admin-generated one-time link.
 */

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

const DEFAULT_FROM = "Jokpe EduTrk <no-reply@jokpe-edu.gov.gh>";

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY || process.env.EMAIL_WEBHOOK_URL);
}

function fromAddress(): string {
  return process.env.MAIL_FROM?.trim() || DEFAULT_FROM;
}

async function postJson(url: string, body: unknown, headers: Record<string, string>) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Email provider returned ${response.status}: ${detail.slice(0, 300)}`);
  }
}

/** Sends one email. Returns false when no provider is configured or delivery fails. */
export async function sendEmail(message: EmailMessage): Promise<boolean> {
  const from = fromAddress();

  try {
    if (process.env.RESEND_API_KEY) {
      await postJson(
        "https://api.resend.com/emails",
        { from, to: [message.to], subject: message.subject, text: message.text, html: message.html },
        { authorization: `Bearer ${process.env.RESEND_API_KEY}` }
      );
      return true;
    }

    if (process.env.EMAIL_WEBHOOK_URL) {
      const token = process.env.EMAIL_WEBHOOK_TOKEN;
      await postJson(
        process.env.EMAIL_WEBHOOK_URL,
        { from, ...message },
        token ? { authorization: `Bearer ${token}` } : {}
      );
      return true;
    }
  } catch (error) {
    console.error("[email] delivery failed:", error instanceof Error ? error.message : error);
  }

  return false;
}
