# TRAVLS Super Admin console

For staff of TRAVLS. Port 3101. See [../README.md](../README.md) for the start, shared code and production.

| Page | What for |
|---|---|
| Overview | Numbers of all partners |
| Cards | Numbers of all cards, for all partners and for each, and every card |
| Tenants | Create a partner, set it up, activate, restrict, suspend, close |
| Tenant: Configuration | What customers can do, products, verification, card products and prices of the partner, fees of customers, limits, the minimum in the float, branding, and every earlier version |
| Tenant: Float | Money of the partner: add, pay out, share of the fees |
| Tenant: Ledger, Operations | Balances and journals; operations without a clear end; cards that differ |
| Tenant: Customers, Verification | One customer or case, restrict, release, reject |
| Tenant: Cards | Cards of the partner; one card with its balance, payments and transfers |
| Approvals | What needs a second person |
| Reconciliation | Balances at the provider against the books |
| Staff, Audit | Accounts of TRAVLS, and who did what |

An approval that this website does not know, or whose content it cannot show completely, has no "Approve" button. When the backend gets a new kind, add it in `src/screens/approvals.tsx` and `src/words.ts`.

Settings: [.env.example](.env.example).
