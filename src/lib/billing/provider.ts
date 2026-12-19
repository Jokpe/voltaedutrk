import { MoMoNetwork } from "@prisma/client";
import { mtnProvider } from "@/lib/billing/mtn";
import { createGenericProvider } from "@/lib/billing/generic";

export type ProviderPaymentStatus = "PENDING" | "SUCCESSFUL" | "FAILED";

export type InitiateInput = {
  /** Our unique, human-readable reference; sent as externalId. */
  reference: string;
  /** UUID/reference used by the network to identify the transaction. */
  providerReference: string;
  amountPesewas: number;
  currency: string;
  phone: string;
  callbackUrl: string;
};

export type InitiateResult = {
  providerReference: string;
  providerStatus: string;
};

export type ProviderStatusResult = {
  status: ProviderPaymentStatus;
  rawStatus: string;
  financialTransactionId?: string;
  amountPesewas?: number;
  currency?: string;
  payer?: string;
};

export type CallbackResult = {
  reference: string | null;
  status: ProviderPaymentStatus | null;
  rawStatus: string;
  financialTransactionId?: string;
  amountPesewas?: number;
  currency?: string;
};

export interface MoMoProvider {
  readonly network: MoMoNetwork;
  initiate(input: InitiateInput): Promise<InitiateResult>;
  check(providerReference: string): Promise<ProviderStatusResult>;
  parseCallback(body: unknown): CallbackResult | null;
}

/**
 * Networks without a signed-callback scheme get a shared secret in the
 * callback URL. The callback is only a hint: the server always re-queries the
 * network before activating a subscription.
 */
export function callbackSecretMatches(request: Request): boolean {
  const expected = process.env.MOMO_CALLBACK_SECRET?.trim();
  if (!expected || expected.length < 16) return false;
  const url = new URL(request.url);
  const provided = url.searchParams.get("key") ?? "";
  if (provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < provided.length; i++) diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

const telecelProvider = createGenericProvider({
  network: MoMoNetwork.TELECEL,
  baseUrlEnv: "TELECEL_MOMO_BASE_URL",
  apiKeyEnv: "TELECEL_MOMO_API_KEY",
  initiatePathEnv: "TELECEL_MOMO_INITIATE_PATH",
  statusPathEnv: "TELECEL_MOMO_STATUS_PATH",
  defaultInitiatePath: "/api/v1/collections/requesttopay",
  defaultStatusPath: "/api/v1/collections/{reference}",
});

const airteltigoProvider = createGenericProvider({
  network: MoMoNetwork.AIRTELTIGO,
  baseUrlEnv: "AIRTELTIGO_MOMO_BASE_URL",
  apiKeyEnv: "AIRTELTIGO_MOMO_API_KEY",
  initiatePathEnv: "AIRTELTIGO_MOMO_INITIATE_PATH",
  statusPathEnv: "AIRTELTIGO_MOMO_STATUS_PATH",
  defaultInitiatePath: "/api/v1/collections/requesttopay",
  defaultStatusPath: "/api/v1/collections/{reference}",
});

const PROVIDERS: Record<MoMoNetwork, MoMoProvider | null> = {
  [MoMoNetwork.MTN]: mtnProvider,
  [MoMoNetwork.TELECEL]: telecelProvider,
  [MoMoNetwork.AIRTELTIGO]: airteltigoProvider,
};

export function providerFor(network: MoMoNetwork): MoMoProvider | null {
  return PROVIDERS[network];
}

export function configuredNetworks(): MoMoNetwork[] {
  return Object.values(MoMoNetwork).filter((network) => providerFor(network) !== null);
}
