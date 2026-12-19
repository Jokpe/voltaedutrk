import { MoMoNetwork } from "@prisma/client";
import type {
  CallbackResult,
  InitiateInput,
  InitiateResult,
  MoMoProvider,
  ProviderStatusResult,
} from "@/lib/billing/provider";
import { mapProviderStatus } from "@/lib/billing/generic";

type Token = { value: string; expiresAt: number };

let cachedToken: Token | null = null;

function config() {
  const apiUser = process.env.MTN_MOMO_API_USER?.trim();
  const apiKey = process.env.MTN_MOMO_API_KEY?.trim();
  const subscriptionKey = process.env.MTN_MOMO_SUBSCRIPTION_KEY?.trim();
  const target = process.env.MTN_MOMO_TARGET_ENVIRONMENT?.trim() || (process.env.NODE_ENV === "production" ? "mtnghana" : "sandbox");
  const baseUrl =
    process.env.MTN_MOMO_BASE_URL?.trim().replace(/\/+$/, "") ||
    (target === "sandbox" ? "https://sandbox.momodeveloper.mtn.com" : "https://momodeveloper.mtn.com");
  return { apiUser, apiKey, subscriptionKey, target, baseUrl };
}

async function accessToken(): Promise<{ value: string; subscriptionKey: string; target: string; baseUrl: string }> {
  const { apiUser, apiKey, subscriptionKey, target, baseUrl } = config();
  if (!subscriptionKey) throw new Error("MTN MoMo subscription key is not configured.");
  if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) {
    return { value: cachedToken.value, subscriptionKey, target, baseUrl };
  }
  if (!apiUser || !apiKey) throw new Error("MTN MoMo API user is not configured.");

  const response = await fetch(`${baseUrl}/collection/token/`, {
    method: "POST",
    headers: {
      authorization: `Basic ${Buffer.from(`${apiUser}:${apiKey}`).toString("base64")}`,
      "Ocp-Apim-Subscription-Key": subscriptionKey,
      "X-Target-Environment": target,
    },
    signal: AbortSignal.timeout(15_000),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`MTN MoMo token request failed (${response.status}): ${body.slice(0, 200)}`);
  let parsed: { access_token?: string; expires_in?: number } = {};
  try {
    parsed = JSON.parse(body) as typeof parsed;
  } catch {
    throw new Error("MTN MoMo token response was not JSON.");
  }
  if (!parsed.access_token) throw new Error("MTN MoMo token response had no access_token.");
  cachedToken = {
    value: parsed.access_token,
    expiresAt: Date.now() + Math.max(60, (parsed.expires_in ?? 3600) - 60) * 1000,
  };
  return { value: cachedToken.value, subscriptionKey, target, baseUrl };
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function pesewas(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value * 100);
  const stringValue = text(value);
  if (!stringValue) return undefined;
  const parsed = Number(stringValue);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : undefined;
}

function build(): MoMoProvider | null {
  const { apiUser, apiKey, subscriptionKey } = config();
  if (!apiUser || !apiKey || !subscriptionKey) return null;

  return {
    network: MoMoNetwork.MTN,

    async initiate(input: InitiateInput): Promise<InitiateResult> {
      const token = await accessToken();
      const response = await fetch(`${token.baseUrl}/collection/v1_0/requesttopay`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token.value}`,
          "Ocp-Apim-Subscription-Key": token.subscriptionKey,
          "X-Target-Environment": token.target,
          "X-Reference-Id": input.providerReference,
          "X-Callback-Url": input.callbackUrl,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          amount: (input.amountPesewas / 100).toFixed(2),
          currency: input.currency,
          externalId: input.reference,
          payer: { partyIdType: "MSISDN", partyId: input.phone },
          payerMessage: "Jokpe EduTrk subscription",
          payeeNote: "30-day student subscription",
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new Error(`MTN RequestToPay failed (${response.status}): ${body.slice(0, 240)}`);
      }
      return { providerReference: input.providerReference, providerStatus: "PENDING" };
    },

    async check(providerReference: string): Promise<ProviderStatusResult> {
      const token = await accessToken();
      const response = await fetch(
        `${token.baseUrl}/collection/v1_0/requesttopay/${encodeURIComponent(providerReference)}`,
        {
          method: "GET",
          headers: {
            authorization: `Bearer ${token.value}`,
            "Ocp-Apim-Subscription-Key": token.subscriptionKey,
            "X-Target-Environment": token.target,
            "X-Reference-Id": providerReference,
          },
          signal: AbortSignal.timeout(15_000),
        }
      );
      const body = await response.text();
      if (!response.ok) throw new Error(`MTN status check failed (${response.status}): ${body.slice(0, 200)}`);
      const json = record(JSON.parse(body)) ?? {};
      const rawStatus = text(json.status) ?? "PENDING";
      const payer = record(json.payer);
      return {
        status: mapProviderStatus(rawStatus),
        rawStatus,
        financialTransactionId: text(json.financialTransactionId),
        amountPesewas: pesewas(json.amount),
        currency: text(json.currency),
        payer: payer ? text(payer.partyId) : undefined,
      };
    },

    parseCallback(body: unknown): CallbackResult | null {
      const root = record(body);
      if (!root) return null;
      const data = record(root.data) ?? root;
      const rawStatus = text(data.status);
      if (!rawStatus) return null;
      return {
        reference: text(data.externalId) ?? text(data.reference) ?? null,
        status: mapProviderStatus(rawStatus),
        rawStatus,
        financialTransactionId: text(data.financialTransactionId),
        amountPesewas: pesewas(data.amount),
        currency: text(data.currency),
      };
    },
  };
}

export const mtnProvider = build();
