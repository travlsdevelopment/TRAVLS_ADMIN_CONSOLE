/** Amounts are whole minor units as text. Numbers of JavaScript are exact up to 2^53 only, so BigInt it is. */

/** Dollars have cents. A coin such as USDT-TRON has 18 decimals. */
export const decimalsOf = (currency: string) => (currency === "USD" ? 2 : 18);

export function formatMinor(minor: string | bigint, currency = "USD"): string {
  const value = BigInt(minor);
  const decimals = decimalsOf(currency);
  const digits = (value < 0n ? -value : value).toString().padStart(decimals + 1, "0");
  const whole = digits.slice(0, -decimals).replace(/\B(?=(\d{3})+$)/g, ",");
  let part = digits.slice(-decimals);
  if (decimals > 2) part = part.replace(/0+$/, "").padEnd(2, "0");
  const sign = value < 0n ? "−" : "";
  return currency === "USD" ? `${sign}$${whole}.${part}` : `${sign}${whole}.${part} ${currency}`;
}
/** "1,250.5" becomes "125050". Undefined when it is no amount in dollars. */
export function toCents(text: string): string | undefined {
  const match = /^\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) return undefined;
  return BigInt(match[1]!.replaceAll(",", "") + (match[2] ?? "").padEnd(2, "0")).toString();
}
/** For a field: without the sign and the commas. */
export const fromCents = (minor: string) => {
  const digits = minor.padStart(3, "0");
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`;
};
/** Hundredths of a percent: 150 is "1.5". */
export const percentOf = (bps: number) => String(bps / 100);
/** Up to two decimals, 0 to 100. */
export function toBps(text: string): number | undefined {
  const match = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) return undefined;
  const bps = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return bps <= 10_000 ? bps : undefined;
}

export interface FeeRule {
  operation: string;
  /** Only for this card product. Without it: for every card that has no own fee. See `fees.ts`. */
  productId?: string;
  currency: string;
  fixedMinor: string;
  percentBps: number;
  minMinor: string | null;
  maxMinor: string | null;
}
/** What the customer pays, as the backend does it: the percentage half up. All of it is for the partner. */
export function feeFor(rule: FeeRule, minor: bigint): bigint {
  let part = (minor * BigInt(rule.percentBps) + 5_000n) / 10_000n;
  if (rule.minMinor !== null && part < BigInt(rule.minMinor)) part = BigInt(rule.minMinor);
  if (rule.maxMinor !== null && part > BigInt(rule.maxMinor)) part = BigInt(rule.maxMinor);
  return BigInt(rule.fixedMinor) + part;
}
/** What the partner pays TRAVLS, as the backend does it: the percentage is rounded up to a cent. */
export const priceFor = (fixedMinor: string, percentBps: number, minor: bigint) => BigInt(fixedMinor) + (minor * BigInt(percentBps) + 9_999n) / 10_000n;
