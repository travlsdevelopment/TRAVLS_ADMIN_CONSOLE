const zone = (timeZone?: string): Intl.DateTimeFormatOptions => ({ timeZone, hourCycle: "h23" });
export const dateTime = (value: string | number, timeZone?: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", ...zone(timeZone) }).format(new Date(value));
export const time = (value: string | number) =>
  new Intl.DateTimeFormat("en-GB", { timeStyle: "short", ...zone() }).format(new Date(value));
export const dateOnly = (value: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date(value));
/** A day of the calendar, such as 2026-12-29. It has no time zone. */
export const day = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`));
export const month = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}-01T00:00:00Z`));

const STEPS = [
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
] as const;
export function ago(value: string): string {
  const seconds = (new Date(value).getTime() - Date.now()) / 1000;
  const words = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  for (const [unit, size] of STEPS) if (Math.abs(seconds) >= size) return words.format(Math.trunc(seconds / size), unit);
  return "just now";
}
export const count = (value: number | string | undefined | null) => BigInt(value ?? 0).toLocaleString("en");
export const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;
/** `customerPerDayMinor` and `CARD_TOPUP` as words, for names that have no text of their own. */
export const humanize = (name: string) => {
  const words = name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_.-]+/g, " ").trim().toLowerCase();
  return (words.charAt(0).toUpperCase() + words.slice(1)).replace(/\b(kyc|api|url|id)\b/gi, (short) => short.toUpperCase());
};
export const countryName = (code: string) => {
  try {
    return new Intl.DisplayNames("en", { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
};
