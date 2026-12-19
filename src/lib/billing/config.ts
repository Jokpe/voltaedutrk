import { MoMoNetwork } from "@prisma/client";
import { appBaseUrl } from "@/lib/env";

/** Every subscription is one calendar month from the moment it is paid. */
export const SUBSCRIPTION_DAYS = 30;

/** How long a student has to approve the prompt on their phone. */
export const PAYMENT_WINDOW_MINUTES = 15;

export const MOMO_NETWORKS = [
  { value: MoMoNetwork.MTN, label: "MTN MoMo", hint: "MTN number" },
  { value: MoMoNetwork.TELECEL, label: "Telecel Cash", hint: "Telecel number" },
  { value: MoMoNetwork.AIRTELTIGO, label: "AirtelTigo Money", hint: "AirtelTigo number" },
] as const;

export function isMoMoNetwork(value: unknown): value is MoMoNetwork {
  return (
    typeof value === "string" &&
    (value === MoMoNetwork.MTN || value === MoMoNetwork.TELECEL || value === MoMoNetwork.AIRTELTIGO)
  );
}

export function networkLabel(network: MoMoNetwork): string {
  return MOMO_NETWORKS.find((item) => item.value === network)?.label ?? network;
}

/**
 * Price in pesewas (100 pesewas = GHS 1). Required in production so a
 * deployment cannot accidentally charge the development default.
 */
export function subscriptionPricePesewas(): number {
  const raw = process.env.SUBSCRIPTION_PRICE_PESEWAS?.trim();
  if (raw) {
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 100 || value > 1_000_000) {
      throw new Error("SUBSCRIPTION_PRICE_PESEWAS must be a whole number between 100 and 1000000.");
    }
    return value;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Set SUBSCRIPTION_PRICE_PESEWAS before taking payments.");
  }
  return 1000; // GHS 10.00, development only
}

export function pesewasToGhs(pesewas: number): string {
  return (pesewas / 100).toFixed(2);
}

/** The network posts its result here. Keep this path public. */
export function momoCallbackUrl(network: MoMoNetwork): string {
  const base = appBaseUrl().replace(/\/+$/, "");
  const secret = process.env.MOMO_CALLBACK_SECRET?.trim();
  const query = secret ? `?key=${encodeURIComponent(secret)}` : "";
  return `${base}/api/payments/callback/${network.toLowerCase()}${query}`;
}
