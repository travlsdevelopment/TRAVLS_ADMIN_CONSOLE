"use client";
import type { Row } from "@/core/changes";
import { count, humanize } from "@/core/format";
import { formatMinor, percentOf } from "@/core/money";
import { KYC_MODES, OPERATIONS, operationName, PRODUCTS, type KycMode, type Product } from "@/core/words";
import { type CardPrice, cardPriceRows } from "@/features/card-products";
import { type Branding, type FeeRule, feeText, type LimitRule, type Products } from "@/features/plan";

export interface Compliance {
  kycMode: KycMode;
  verificationLevel: string | null;
  approvalReference: string | null;
}
/** What has to stay in the float at a payout. "0" is a decision too: everything can be paid out. */
export interface FloatPolicy {
  minimumMinor: string;
  agreementReference: string;
}
export interface Settings {
  products: Products;
  compliance: Compliance;
  fees: FeeRule[];
  limits: LimitRule[];
  branding: Branding;
  /** `null` until it was agreed. Versions from before this setting do not have it. */
  float?: FloatPolicy | null;
  /** Missing in versions from before this setting, and with an older backend. */
  cardProducts?: CardPrice[];
}
export interface Configuration extends Settings {
  tenantId: string;
  configVersion: number;
}
const row = (label: string, before: string | null, after: string | null): Row => [label, before, after, before !== after];
const changed = (rows: Row[]) => rows.filter((r) => r[3]);
const operations = Object.keys(OPERATIONS);
const at = <T extends { operation: string }>(rules: T[], operation: string) => rules.find((r) => r.operation === operation);

export const productRows = (from: Products, to: Products) =>
  changed((Object.keys(PRODUCTS) as Product[]).map((p) => row(PRODUCTS[p][0], from[p]?.enabled ? "On" : "Off", to[p]?.enabled ? "On" : "Off")));
export const complianceRows = (from: Compliance, to: Compliance) =>
  changed([
    row("Verification", KYC_MODES[from.kycMode]?.[0] ?? from.kycMode, KYC_MODES[to.kycMode]?.[0] ?? to.kycMode),
    row("Level", from.verificationLevel, to.verificationLevel),
    row("Approval reference", from.approvalReference, to.approvalReference),
  ]);
export const feeRows = (from: FeeRule[], to: FeeRule[]) =>
  changed(
    operations.flatMap((o) => {
      const [a, b] = [at(from, o), at(to, o)];
      const share = (r?: FeeRule) => (r ? `${percentOf(r.partnerShareBps)}%` : null);
      return [row(operationName(o), feeText(a), feeText(b)), row(`${operationName(o)}: share of the partner`, share(a), share(b))];
    }),
  );
export const LIMIT_FIELDS = [
  ["minPerOperationMinor", "Lowest for one operation"],
  ["maxPerOperationMinor", "Highest for one operation"],
  ["customerPerDayMinor", "Customer per day"],
  ["customerPerMonthMinor", "Customer per month"],
  ["customerPerDayCount", "Operations of a customer per day"],
  ["tenantPerDayMinor", "All customers per day"],
  ["tenantPerMonthMinor", "All customers per month"],
] as const;
export const limitRows = (from: LimitRule[], to: LimitRule[]) =>
  operations.flatMap((o) => {
    const [a, b] = [at(from, o), at(to, o)];
    const show = (rule: LimitRule | undefined, key: (typeof LIMIT_FIELDS)[number][0]) =>
      rule ? (key === "customerPerDayCount" ? count(rule[key]) : formatMinor(rule[key])) : "Not available";
    if (!a && !b) return [];
    if (a && !b) return [row(operationName(o), "Available", "Not available")];
    return changed(LIMIT_FIELDS.map(([key, label]) => row(`${operationName(o)}: ${label.toLowerCase()}`, show(a, key), show(b, key))));
  });
export const minimumText = (policy: FloatPolicy | null | undefined) =>
  policy ? (policy.minimumMinor === "0" ? "$0.00: everything can be paid out" : formatMinor(policy.minimumMinor)) : "Not agreed yet: nothing can be paid out";
/** Both rows as soon as one differs: the amount and its agreement belong together. */
export const floatRows = (from: FloatPolicy | null | undefined, to: FloatPolicy | null | undefined) => {
  const rows = [row("Has to stay in the float", minimumText(from), minimumText(to)), row("Agreement", from?.agreementReference ?? null, to?.agreementReference ?? null)];
  return rows.some((r) => r[3]) ? rows : [];
};
export const brandingRows = (from: Branding, to: Branding) =>
  changed([
    ...(["name", "primaryColor", "secondaryColor", "supportEmail"] as const).map((key) => row(humanize(key), from[key], to[key])),
    row("Logo", from.logoId?.slice(0, 8) ?? null, to.logoId?.slice(0, 8) ?? null),
  ]);
/** Everything that differs between two versions. */
export const settingsRows = (from: Settings, to: Settings) => [
  ...productRows(from.products, to.products),
  ...complianceRows(from.compliance, to.compliance),
  ...feeRows(from.fees, to.fees),
  ...limitRows(from.limits, to.limits),
  ...floatRows(from.float, to.float),
  ...cardPriceRows(from.cardProducts, to.cardProducts),
  ...brandingRows(from.branding, to.branding),
];
