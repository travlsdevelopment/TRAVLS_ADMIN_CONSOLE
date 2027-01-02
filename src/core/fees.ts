import type { FeeRule } from "./money.ts";

/** Fees of cards can differ from card to card. A rule without `productId` is for every card that has no own one. */
const CARDS = ["CARD_ISSUE", "CARD_TOPUP", "CARD_WITHDRAW"];
export const isCardFee = (operation: string) => CARDS.includes(operation);

type Key = Pick<FeeRule, "operation" | "productId">;
export const feeKey = ({ operation, productId = "" }: Key) => `${operation}:${productId}`;
export const ownFee = (fees: FeeRule[], key: Key) => fees.find((f) => feeKey(f) === feeKey(key));
/** The fee that counts, as the backend finds it. */
export const feeOf = (fees: FeeRule[], { operation, productId }: Key) => ownFee(fees, { operation, productId }) ?? ownFee(fees, { operation });

const sameFee = (a: FeeRule | undefined, b: FeeRule | undefined) =>
  a === b || (!!a && !!b && a.fixedMinor === b.fixedMinor && a.percentBps === b.percentBps && a.minMinor === b.minMinor && a.maxMinor === b.maxMinor);

/**
 * The list to save, from what somebody has written for each card, for any other card and for the
 * wallet. A card gets an own rule only when it needs one, so that saving something else changes
 * nothing for cards. Cards that are not on the screen keep their rules.
 */
export function feesToSave(before: FeeRule[], written: FeeRule[], cards: string[]): FeeRule[] {
  const rest = before.filter((f) => f.productId !== undefined && !cards.includes(f.productId));
  const needed = written.filter((f) => f.productId === undefined || ownFee(before, f) || !sameFee(f, ownFee(written, { operation: f.operation })));
  return [...needed, ...rest];
}
/** The same rule as in the backend: only taking a fee away restricts. Not when another one counts then. */
export const onlyRemoved = (from: FeeRule[], to: FeeRule[]) =>
  to.every((f) => sameFee(f, ownFee(from, f))) && from.every((f) => f.productId === undefined || ownFee(to, f) || !ownFee(to, { operation: f.operation }));

/** Every fee that differs, with the one that counts before and after. */
export const changedFees = (from: FeeRule[], to: FeeRule[]) =>
  [...new Map([...from, ...to].map((f) => [feeKey(f), { operation: f.operation, productId: f.productId }])).values()]
    .map((key) => ({ ...key, before: feeOf(from, key), after: feeOf(to, key) }))
    .filter(({ before, after }) => !sameFee(before, after));
