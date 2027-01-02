import { text } from "@/core/words";

export const APPROVAL_ACTIONS: Record<string, string> = {
  "tenant.activate": "Activate partner",
  "tenant.close": "Close partner",
  "tenant.configuration.products": "Change products",
  "tenant.configuration.compliance": "Change verification",
  "tenant.configuration.fees": "Change the fees of customers",
  "tenant.configuration.cardProducts": "Change card products and their prices",
  "tenant.configuration.operationPrices": "Change prices of the partner",
  "tenant.configuration.limits": "Change limits",
  "tenant.configuration.float": "Change the minimum in the float",
  "tenant.float.fund": "Add money to the float",
  "tenant.float.payout": "Pay money out of the float",
  "tenant.float.payout.cancel": "Cancel a payout",
  "tenant.fee_share.pay": "Pay the fees of customers to the partner",
  "api_key.limit.raise": "Raise the daily limit of an API key",
  "operation.settle": "Finish an unclear operation",
  "reconciliation.confirm": "Confirm a difference as money of TRAVLS",
  "staff.privileged_access": "Give privileged access",
};
export const accountName = text({
  CUSTODY: "Coins in custody",
  PROVIDER_FLOAT: "Dollars at the provider",
  CARD_BALANCES: "Balances of cards",
  CARD_DEBTS: "Debts of cards",
  DIFFERENCES: "Differences",
  CUSTOMER_WALLET: "Wallets of customers",
  CUSTOMER_CARD: "Cards of customers",
  PARTNER_FUNDS: "Money of the partner",
  PARTNER_FEES_PAYABLE: "Fees for the partner",
  PLATFORM_FEES: "Fees of TRAVLS",
  CARD_LOSSES: "Losses of cards",
});
export const accountType = text({ ASSET: "Asset", LIABILITY: "Owed to others", REVENUE: "Income", EXPENSE: "Cost" });
export const ledgerProblem = text({
  JOURNAL_NOT_BALANCED: "A journal is not balanced",
  BALANCE_DIFFERS: "A balance differs from its journals",
  HELD_DIFFERS: "The money set aside differs from its holds",
  HOLD_DIFFERS: "A hold differs from its history",
});
/** Our own codes in the history of a case. */
export const caseCode = text({
  COMPLIANCE: "Rejected by TRAVLS",
  REOPENED: "Reopened by TRAVLS",
  LOST: "Never arrived at the provider",
});
