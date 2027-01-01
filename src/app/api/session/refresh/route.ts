import { NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE } from "@/core/cookie";
import { clearTokens, clockOf, newClock, ok, readClock, renewTokens, signedOut, storeTokens, wrongOrigin } from "@/core/server";

/** Another tab may have renewed a moment ago. Then the cookies of this request are fresh already. */
const FRESH_MS = 2 * 60_000;

/** Browsers call this one at a time, see `renew` in api.ts. */
export async function POST(request: NextRequest) {
  const wrong = wrongOrigin(request);
  if (wrong) return wrong;
  const clock = readClock(request);
  if (!clock) return clearTokens(signedOut());
  const forced = request.nextUrl.searchParams.has("force");
  if (!forced && request.cookies.has(ACCESS_COOKIE) && clock.accessUntil - Date.now() > FRESH_MS) return ok(clockOf(clock));
  const tokens = await renewTokens(request);
  if (tokens instanceof NextResponse) return tokens.status === 401 ? clearTokens(tokens) : tokens;
  const renewed = newClock(tokens, clock.startedAt);
  return storeTokens(ok(clockOf(renewed)), tokens, renewed);
}
