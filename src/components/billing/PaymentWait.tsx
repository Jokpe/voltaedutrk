"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Card, PageHeader } from "@/components/ui";

export function PaymentWait({ reference, networkLabel }: { reference: string; networkLabel: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("Waiting for your wallet approval...");
  const [paid, setPaid] = useState(false);
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function poll() {
      try {
        const response = await fetch("/api/payments/status", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ reference }),
        });
        const result = (await response.json()) as { paid?: boolean; message?: string };
        if (cancelled) return;
        setMessage(result.message ?? "Waiting...");
        setAttempts((value) => value + 1);
        if (result.paid) {
          setPaid(true);
          router.refresh();
        }
      } catch {
        if (!cancelled) setMessage("Connection lost. Retrying...");
      }
    }
    void poll();
    const timer = window.setInterval(poll, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [reference, router]);

  return (
    <>
      <PageHeader emoji="⏳" title="Check your phone" subtitle={`Approve the ${networkLabel} prompt to finish.`} />
      <Card tint="sky" className="mx-auto max-w-2xl">
        <p className="font-black text-ink">Reference: {reference}</p>
        <p className="mt-2 text-sm font-semibold text-ink/65">{message}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          {paid ? (
            <Link href="/learning/games" className="inline-flex min-h-12 items-center rounded-2xl bg-mint px-5 font-extrabold text-white shadow-pop">
              Play the Arcade →
            </Link>
          ) : (
            <Link href="/subscribe" className="inline-flex min-h-12 items-center rounded-2xl bg-white px-5 font-extrabold text-ink shadow-pop">
              Back to subscriptions
            </Link>
          )}
        </div>
        {attempts > 8 && !paid && (
          <div className="mt-5">
            <Alert kind="info">No approval yet? Check your wallet messages, then start a new payment if the prompt expired.</Alert>
          </div>
        )}
      </Card>
    </>
  );
}
