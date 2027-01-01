import { NextRequest } from "next/server";
import { clockOf, ok, readClock, signedOut } from "@/core/server";

/** When the session ends, as all tabs know it. Asks nobody and renews nothing. */
export function GET(request: NextRequest) {
  const clock = readClock(request);
  return clock ? ok(clockOf(clock)) : signedOut();
}
