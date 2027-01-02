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
/** What a customer who is not verified can do. `status`: as the backend gives it, null before the start. */
export function verificationHint(status: string | null): string | undefined {
  if (status === "APPROVED") return undefined;
  if (status === "REJECTED" || status === "REQUIRES_RESUBMISSION" || status === "MANUAL_REVIEW") return "Wallet and cards are closed until the verification is approved.";
  return "Cards need the verification. The wallet works without it, except after a refusal or a manual review.";
}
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
  callback: { PROCESSED: ["Processed", "ok"], IGNORED: ["Not needed", "plain"], WAITING: ["Waiting", "info"], GIVEN_UP: ["Given up", "bad"] },
  payout: { RESERVED: ["Set aside", "warn"], PAID: ["Paid", "ok"], CANCELLED: ["Cancelled", "plain"] },
  card: {
    REQUESTED: ["Ordered", "warn"],
    ACTIVE: ["Active", "ok"],
    FROZEN: ["Frozen", "info"],
    BLOCKED: ["Blocked", "bad"],
    CANCELLED: ["Cancelled", "plain"],
    FAILED: ["Not created", "plain"],
  },
  cardPayment: {
    AUTHORIZED: ["Not final yet", "warn"],
    SETTLED: ["Paid", "ok"],
    DECLINED: ["Declined", "bad"],
    EXPIRED: ["Given back", "plain"],
  },
  cardOperation: {
    STARTED: ["Started", "info"],
    SUBMITTED: ["At the provider", "info"],
    UNKNOWN: ["Unclear", "warn"],
    IN_PROGRESS: ["In progress", "info"],
    COMPLETED: ["Done", "ok"],
    FAILED: ["Failed", "bad"],
  },
  /** Wallet, transfers of cards and card payments in one list. The last three are for payments only. */
  transaction: {
    COMPLETED: ["Done", "ok"],
    IN_PROGRESS: ["In progress", "info"],
    FAILED: ["Failed", "bad"],
    AUTHORIZED: ["Not final yet", "warn"],
    DECLINED: ["Declined", "bad"],
    EXPIRED: ["Given back", "plain"],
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
  referrals: ["Referrals", "No longer in use: customers do not sign in at TRAVLS any more"],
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
/** The product that has to be on for it. */
export const PRODUCT_OF: Record<keyof typeof OPERATIONS, Product> = { CARD_ISSUE: "cards", CARD_TOPUP: "cards", CARD_WITHDRAW: "cards", WALLET_CONVERT: "wallet", WALLET_WITHDRAW: "wallet" };
/** The partner pays TRAVLS one price for each. New cards and top-ups have a price for each card product. */
export const PARTNER_PRICED = ["CARD_WITHDRAW", "WALLET_CONVERT", "WALLET_WITHDRAW"] as const;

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
  "tenant.read": ["Read company and plan", "Company, products, prices, fees and limits"],
  "customer.create": ["Create customers", "And change their e-mail address"],
  "customer.read": ["Read customers", "Find them, with status and verification"],
  "customer.restrict": ["Restrict customers", "Stop new transactions. Only people can release"],
  "customer.export": ["Export customer data", "Everything that is stored about one customer"],
  "customer.fee.update": ["Change customer fees", "What your customers pay. Works at once"],
  "kyc.read": ["Read verification", "Status, and the codes for the form"],
  "kyc.submit": ["Send verification", "Pictures and details of customers"],
  "customer.balance.read": ["Read wallets", "Balances of customers"],
  "transaction.read": ["Read transactions", "History of wallet and cards"],
  "wallet.use": ["Use wallets", "Deposit addresses, quotes, and changing coins to dollars"],
  "wallet.withdraw": ["Send coins out", "Moves money out, so it needs a daily limit"],
  "card.manage": ["Manage cards", "See, freeze, open again and cancel"],
  "card.fund": ["Pay for cards", "New cards and top-ups. Moves money out, so it needs a daily limit"],
  "card.details.read": ["Read card numbers", "Number, CVV and expiry. Switched off until TRAVLS opens it"],
  "transaction.refund": ["Refund transactions", "No route uses this yet"],
  "ledger.read": ["Read balances", "No route uses this yet"],
  "webhook.manage": ["Manage webhooks", "Create, check and switch off endpoints"],
};
/** With one of these, a key can move money out, so it has a daily limit. */
export const movesMoneyOut = (scopes: readonly string[]) => scopes.some((s) => s === "wallet.withdraw" || s === "card.fund");
/** In `allowedAddresses` of a key, instead of addresses. */
export const ANYWHERE = "ANYWHERE";

export const EVENTS: Record<string, string> = {
  "tenant.activated.v1": "Company was activated",
  "tenant.suspended.v1": "Company was suspended",
  "tenant.configuration.changed.v1": "Plan or branding changed",
  "customer.registered.v1": "Customer was created",
  "kyc.status.changed.v1": "Verification of a customer changed",
  "wallet.deposit.completed.v1": "Coins arrived in a wallet",
  "wallet.operation.ended.v1": "Conversion or withdrawal ended",
  "card.operation.ended.v1": "New card, top-up or return ended",
  "card.status.changed.v1": "Status of a card changed",
  "card.transaction.changed.v1": "Payment with a card is new or changed",
};
export const eventName = text(EVENTS);

export const AREAS: Record<string, string> = {
  PRODUCTS: "Products",
  KYC_POLICY: "Verification",
  FEES: "Fees of customers",
  CARD_PRODUCTS: "Card products",
  OPERATION_PRICES: "Prices of the partner",
  LIMITS: "Limits",
  BRANDING: "Branding",
  FLOAT: "Minimum in the float",
};
/** Parts of a path in `missingFields` that do not explain themselves. Pictures have the names of the provider. */
const FIELDS: Record<string, string> = {
  "proofOfAddress.fileId": "Proof of address",
  "proofOfAddress.issueDate": "Date of the proof of address",
  proofOfAddressIssueDate: "Date of the proof of address",
  "idDocument.frontFileId": "Front of the ID document",
  "idDocument.backFileId": "Back of the ID document",
  "idDocument.selfieFileId": "Selfie",
  "idDocument.type": "Type of the ID document",
  "idDocument.number": "Number of the ID document",
  "idDocument.issueDate": "Issue date of the ID document",
  "idDocument.expiryDate": "Expiry date of the ID document",
};
/** Fields as `missingFields` names them. */
export const fieldName = (path: string) => FIELDS[path] ?? humanize(path.replace(/^.*\./, ""));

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
