import { MoMoNetwork } from "@prisma/client";
import {
  CallbackResult,
  InitiateInput,
  InitiateResult,
  MoMoProvider,
  ProviderPaymentStatus,
  ProviderStatusResult,
} from "@/lib/billing/provider";

type Config = {
  network: MoMoNetwork;
  baseUrlEnv: string;
  apiKeyEnv: string;
  initiatePathEnv: string;
  statusPathEnv: string;
  defaultInitiatePath: string;
  defaultStatusPath: string;
};

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

/** Normalise the many status words used by different wallets. */
export function mapProviderStatus(raw: string): ProviderPaymentStatus {
  const value = raw.trim().toUpperCase();
  if (["SUCCESSFUL", "SUCCESS", "COMPLETED", "PAID", "APPROVED"].includes(value)) return "SUCCESSFUL";
  if (["FAILED", "FAILURE", "CANCELLED", "CANCELED", "REJECTED", "EXPIRED", "TIMEOUT"].includes(value)) return "FAILED";
  return "PENDING";
}

function pesewas(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value * 100);
  const stringValue = text(value);
  if (!stringValue) return undefined;
  const parsed = Number(stringValue);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : undefined;
}

async function request(url: string, init: RequestInit): Promise<Record<string, unknown>> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
  const body = await response.text();
  let json: Record<string, unknown> = {};
  try {
    json = record(JSON.parse(body)) ?? {};
  } catch {
    json = {};
  }
  if (!response.ok) {
    throw new Error(`Mobile money provider returned ${response.status}: ${body.slice(0, 240)}`);
  }
  return json;
}

/**
 * Telecel Cash and AirtelTigo Money issue merchant credentials and endpoint
 * paths as part of their partner onboarding (there is no public self-serve
 * sandbox). This adapter implements the common RequestToPay + status-query
 * shape and reads the real paths from environment variables, so no code change
 * is needed once the merchant agreement supplies them.
 */
export function createGenericProvider(config: Config): MoMoProvider | null {
  const baseUrl = process.env[config.baseUrlEnv]?.trim().replace(/\/+$/, "");
  const apiKey = process.env[config.apiKeyEnv]?.trim();
  if (!baseUrl || !apiKey) return null;

  return {
    network: config.network,
    async initiate(input: InitiateInput): Promise<InitiateResult> {
      const path = process.env[config.initiatePathEnv]?.trim() || config.defaultInitiatePath;
      const json = await request(`${baseUrl}${path}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          reference: input.reference,
          externalId: input.reference,
          amount: (input.amountPesewas / 100).toFixed(2),
          currency: input.currency,
          msisdn: input.phone,
          phone: input.phone,
          callbackUrl: input.callbackUrl,
          payerMessage: "Jokpe EduTrk subscription",
          payeeNote: "30-day student subscription",
        }),
      });
      const providerReference =
        text(json.transactionId) ?? text(json.reference) ?? text(json.id) ?? input.providerReference;
      return {
        providerReference,
        providerStatus: text(json.status) ?? "PENDING",
      };
    },
    async check(providerReference: string): Promise<ProviderStatusResult> {
      const template = process.env[config.statusPathEnv]?.trim() || config.defaultStatusPath;
      const path = template.replace("{reference}", encodeURIComponent(providerReference));
      const json = await request(`${baseUrl}${path}`, {
        method: "GET",
        headers: { "x-api-key": apiKey, authorization: `Bearer ${apiKey}` },
      });
      const rawStatus = text(json.status) ?? text(json.state) ?? "PENDING";
      return {
        status: mapProviderStatus(rawStatus),
        rawStatus,
        financialTransactionId: text(json.financialTransactionId) ?? text(json.transactionId),
        amountPesewas: pesewas(json.amount),
        currency: text(json.currency),
        payer: text(json.payer) ?? text(json.msisdn),
      };
    },
    parseCallback(body: unknown): CallbackResult | null {
      const root = record(body);
      if (!root) return null;
      const data = record(root.data) ?? root;
      const rawStatus = text(data.status) ?? text(data.state);
      if (!rawStatus) return null;
      return {
        reference: text(data.externalId) ?? text(data.reference) ?? text(data.merchantReference) ?? null,
        status: mapProviderStatus(rawStatus),
        rawStatus,
        financialTransactionId: text(data.financialTransactionId) ?? text(data.transactionId),
        amountPesewas: pesewas(data.amount),
        currency: text(data.currency),
      };
    },
  };
}
