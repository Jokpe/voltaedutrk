import { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

export type OutboxItem = {
  eventKey: string;
  kind: string;
  recipientId?: string | null;
  recipientEmail: string;
  subject: string;
  text: string;
};

function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function queueOutbox(tx: Tx, items: OutboxItem[]) {
  const rows = items
    .filter((item) => item.recipientEmail && item.recipientEmail.includes("@"))
    .map((item) => ({
      eventKey: item.eventKey,
      kind: item.kind,
      recipientId: item.recipientId ?? null,
      recipientEmail: item.recipientEmail,
      subject: item.subject,
      text: item.text,
      html: `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#1f2937"><h2 style="margin:0 0 12px 0">Jokpe EduTrk</h2><p>${esc(item.text).replace(/\n/g, "<br/>")}</p><p style="margin-top:16px;font-size:12px;color:#6b7280">This is an automatic message from Jokpe EduTrk.</p></div>`,
    }));
  if (rows.length === 0) return;
  await tx.notificationOutbox.createMany({ data: rows, skipDuplicates: true });
}
