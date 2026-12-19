/**
 * Ghana MSISDN handling. Numbers are normalised to the 233XXXXXXXXX form
 * required by every mobile-money API.
 *
 * We deliberately do NOT reject a number because its prefix "looks like" a
 * different network: Ghana has mobile number portability, so the selected
 * network is authoritative and the network itself validates the wallet.
 */

export function normalizeGhanaPhone(input: string): string | null {
  const digits = input.replace(/[\s()\-]/g, "").trim();
  if (!/^\+?\d+$/.test(digits)) return null;

  let local = digits;
  if (local.startsWith("+233")) local = `233${local.slice(4)}`;
  else if (local.startsWith("233")) local = local;
  else if (local.startsWith("0")) local = `233${local.slice(1)}`;
  else return null;

  return /^233\d{9}$/.test(local) ? local : null;
}

/** Keep enough digits to be recognisable, never the full wallet number. */
export function maskPhone(phone: string): string {
  return /^233\d{9}$/.test(phone) ? `${phone.slice(0, 5)}*****${phone.slice(-3)}` : "233*********";
}

export function displayPhone(phone: string): string {
  // 233 24 123 4567 -> 024 123 4567
  return `0${phone.slice(3, 5)} ${phone.slice(5, 8)} ${phone.slice(8)}`;
}
