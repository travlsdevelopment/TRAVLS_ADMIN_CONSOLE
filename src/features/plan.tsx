"use client";
import { formatMinor, percentOf, type FeeRule } from "@/core/money";
import { count } from "@/core/format";
import { Badge, None } from "@/core/ui";
import { OPERATIONS, operationName, type KycMode, type Product } from "@/core/words";

export type { FeeRule };
export interface LimitRule {
  operation: string;
  currency: string;
  minPerOperationMinor: string;
  maxPerOperationMinor: string;
  customerPerDayMinor: string;
  customerPerMonthMinor: string;
  customerPerDayCount: number;
  tenantPerDayMinor: string;
  tenantPerMonthMinor: string;
}
export interface Branding {
  name: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  supportEmail: string | null;
  /** The console gets the id, partners get the path. */
  logoId?: string | null;
  logoPath?: string | null;
}
export type Products = Record<Product, { enabled: boolean }>;
export interface Plan {
  configVersion: number;
  products: Products;
  compliance: { kycMode: KycMode };
  fees: FeeRule[];
  limits: LimitRule[];
  branding: Branding;
}
const names = Object.keys(OPERATIONS);
const NotAvailable = () => <Badge>Not available</Badge>;

export function feeText(rule: FeeRule | undefined): string {
  if (!rule) return "Not available";
  const parts = [];
  if (rule.fixedMinor !== "0") parts.push(formatMinor(rule.fixedMinor));
  if (rule.percentBps) {
    const bounds = [rule.minMinor && `at least ${formatMinor(rule.minMinor)}`, rule.maxMinor && `at most ${formatMinor(rule.maxMinor)}`].filter(Boolean).join(", ");
    parts.push(`${percentOf(rule.percentBps)}%${bounds && ` (${bounds})`}`);
  } else if (rule.minMinor && rule.minMinor !== "0") parts.push(formatMinor(rule.minMinor));
  return parts.join(" + ") || "$0.00";
}
const HEAD = "border-b border-line bg-sunken/60 px-5 py-3 text-[13px] font-medium text-muted";
const CELL = "px-5 py-3 text-right";

export function FeeTable({ fees, you }: { fees: FeeRule[]; you?: boolean }) {
  const share = you ? "Your share" : "Share of the partner";
  return (
    <table className="rows w-full text-left">
      <thead>
        <tr>
          <th scope="col" className={HEAD}>Operation</th>
          <th scope="col" className={`${HEAD} text-right`}>The customer pays</th>
          <th scope="col" className={`${HEAD} text-right`}>{share}</th>
        </tr>
      </thead>
      <tbody>
        {names.map((key) => {
          const rule = fees.find((f) => f.operation === key);
          return (
            <tr key={key} className="border-b border-line last:border-0">
              <td className="px-5 py-3">{operationName(key)}</td>
              <td data-label="The customer pays" className={CELL}>{rule ? feeText(rule) : <NotAvailable />}</td>
              <td data-label={share} className={CELL}>{rule ? `${percentOf(rule.partnerShareBps)}% of the fee` : <None />}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
export function LimitTable({ limits }: { limits: LimitRule[] }) {
  const heads = ["One operation", "Customer per day", "Customer per month", "All customers per day", "All customers per month"];
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Limits">
      <table className="rows w-full text-left">
        <thead>
          <tr>
            <th scope="col" className={HEAD}>Operation</th>
            {heads.map((h) => (
              <th key={h} scope="col" className={`${HEAD} text-right`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {names.map((key) => {
            const r = limits.find((l) => l.operation === key);
            return (
              <tr key={key} className="border-b border-line last:border-0">
                <td className="px-5 py-3">{operationName(key)}</td>
                {r ? (
                  [
                    `${formatMinor(r.minPerOperationMinor)} – ${formatMinor(r.maxPerOperationMinor)}`,
                    `${formatMinor(r.customerPerDayMinor)}, ${count(r.customerPerDayCount)}×`,
                    formatMinor(r.customerPerMonthMinor),
                    formatMinor(r.tenantPerDayMinor),
                    formatMinor(r.tenantPerMonthMinor),
                  ].map((text, i) => (
                    <td key={i} data-label={heads[i]} className={`${CELL} sm:whitespace-nowrap`}>{text}</td>
                  ))
                ) : (
                  <td data-label="" colSpan={5} className={CELL}><NotAvailable /></td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
