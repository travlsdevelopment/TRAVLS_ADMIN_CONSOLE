import { site } from "@/site";
import { humanize } from "./format";

/** Every code of the backend and how people read it. A code that is missing here is shown as neutral text. */
export type Tone = "ok" | "warn" | "bad" | "info" | "plain";
type Words = Record<string, readonly [text: string, tone: Tone]>;

const VERIFICATION: Words = {
  INITIATED: ["Started", "plain"],
  PENDING_CUSTOMER: ["Waiting for customer", "warn"],
  REQUIRES_RESUBMISSION: ["Has to send again", "warn"],
  SUBMITTED: ["Sent to provider", "info"],
  PROVIDER_REVIEW: ["In review at provider", "info"],
  MANUAL_REVIEW: ["Manual review", "info"],
  APPROVED: ["Verified", "ok"],
  REJECTED: ["Rejected", "bad"],
  EXPIRED: ["Expired", "plain"],
  CANCELLED: ["Cancelled", "plain"],
};
export const STATES = {
  tenant: {
    PENDING: ["Being set up", "plain"],
    UNDER_REVIEW: ["Under review", "info"],
    ACTIVE: ["Active", "ok"],
    RESTRICTED: ["Restricted", "warn"],
    SUSPENDED: ["Suspended", "bad"],
    CLOSING: ["Closing", "warn"],
    CLOSED: ["Closed", "plain"],
    MIGRATING: ["Maintenance", "info"],
  },
  customer: { ACTIVE: ["Active", "ok"], RESTRICTED: ["Restricted", "warn"], CLOSED: ["Closed", "plain"] },
  verification: VERIFICATION,
  staff: { ACTIVE: ["Active", "ok"], INVITED: ["Invited", "warn"], DISABLED: ["Disabled", "plain"] },
  domain: { VERIFIED: ["Verified", "ok"], FAILED: ["Not found yet", "warn"], PENDING: ["Not checked", "plain"] },
  apiKey: { ACTIVE: ["Active", "ok"], REVOKED: ["Revoked", "bad"], EXPIRED: ["Expired", "plain"] },
  endpoint: { ACTIVE: ["Active", "ok"], PENDING: ["Not checked", "warn"], DISABLED: ["Switched off", "plain"] },
  delivery: { DELIVERED: ["Delivered", "ok"], DEAD: ["Given up", "bad"], QUEUED: ["Waiting to be sent", "info"] },
  payout: { RESERVED: ["Set aside", "warn"], PAID: ["Paid", "ok"], CANCELLED: ["Cancelled", "plain"] },
  card: {
    ACTIVE: ["Active", "ok"],
    FROZEN: ["Frozen", "info"],
    BLOCKED: ["Blocked", "bad"],
    CANCELLED: ["Cancelled", "plain"],
  },
} satisfies Record<string, Words>;
export type StateKind = keyof typeof STATES;
export const stateOf = (kind: StateKind, value: string): readonly [string, Tone] =>
  (STATES[kind] as Words)[value] ?? [humanize(value), "plain"];
export const stateOptions = (kind: StateKind, only?: string[]) =>
  Object.entries(STATES[kind] as Words)
    .filter(([key]) => !only || only.includes(key))
    .map(([key, [text]]) => [key, text] as const);

export const text = (words: Record<string, string>) => (key: string) => words[key] ?? humanize(key);

export const roleName = text(site.roles);

export const PRODUCTS = {
  wallet: ["Wallet", "Customers hold dollars and coins"],
  cards: ["Cards", "Virtual cards paid from the wallet"],
  payments: ["Payments", "Payments to others"],
  referrals: ["Referrals", "Customers invite customers"],
} as const;
export type Product = keyof typeof PRODUCTS;

export const OPERATIONS = {
  CARD_ISSUE: "New card",
  CARD_TOPUP: "Card top-up",
  CARD_WITHDRAW: "Card to wallet",
  WALLET_CONVERT: "Convert to dollars",
  WALLET_WITHDRAW: "Withdraw coins",
} as const;
export const operationName = text(OPERATIONS);

export const KYC_MODES = {
  BLOCKED: ["Blocked", "Nobody can be verified, and products with money stay off."],
  SWIPEO_NATIVE: ["Swipeo", "Customers are verified by Swipeo."],
  SUMSUB_CENTRAL: ["Sumsub", "Needs the name of the verification level."],
  MANUAL_REVIEW: ["Manual review", "Needs the reference of the approval of this procedure."],
} as const;
export type KycMode = keyof typeof KYC_MODES;

export const DOMAIN_TYPES: Record<string, string> = {
  CUSTOMER_APP: "App for customers",
  PARTNER_PORTAL: "Partner Portal",
  API: "API",
};
export const API_SCOPES: Record<string, readonly [string, string]> = {
  "tenant.read": ["Read company and plan", "Company, products, fees and limits"],
  "transaction.read": ["Read transactions", "No route uses this yet"],
  "transaction.refund": ["Refund transactions", "No route uses this yet"],
  "ledger.read": ["Read balances", "No route uses this yet"],
  "webhook.manage": ["Manage webhooks", "Create, check and switch off endpoints"],
};
export const EVENTS: Record<string, string> = {
  "tenant.activated.v1": "Company was activated",
  "tenant.suspended.v1": "Company was suspended",
  "tenant.configuration.changed.v1": "Plan or branding changed",
  "customer.registered.v1": "Customer signed up",
  "kyc.status.changed.v1": "Verification of a customer changed",
};
export const eventName = text(EVENTS);

export const AREAS: Record<string, string> = {
  PRODUCTS: "Products",
  KYC_POLICY: "Verification",
  FEES: "Fees",
  LIMITS: "Limits",
  BRANDING: "Branding",
  FLOAT: "Minimum in the float",
};
/** Fields as `missingFields` names them. */
export const fieldName = (path: string) => humanize(path.replace(/^.*\./, ""));

/** `details.problem` of a webhook that was not accepted, and `lastError` of a delivery. */
export function webhookProblem(code: string): string {
  const http = /^HTTP_(\d+)$/.exec(code);
  if (http) return `The server answered with status ${http[1]}. It has to be 200 to 299.`;
  return (
    {
      WRONG_ANSWER: "The server answered, but did not send the challenge back.",
      ADDRESS_NOT_ALLOWED: "The host name leads to a private address. It has to be reachable from the internet.",
      ANSWER_TOO_LONG: "The answer was too long. Send only the challenge.",
      TIMEOUT: "The server did not answer within 10 seconds.",
      HOST_NOT_FOUND: "The host name was not found in DNS.",
      CERTIFICATE_INVALID: "The TLS certificate is not valid.",
      CONNECTION_FAILED: "No connection to the server was possible.",
    }[code] ?? humanize(code)
  );
}
