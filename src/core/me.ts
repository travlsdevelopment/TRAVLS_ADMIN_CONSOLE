import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE } from "./cookie";
import { askGateway, clockOf, readClock, relay, signedOut, unreachable } from "./server";
import type { Me } from "./types";

/** Who is signed in, and what this person may do. Asked for each page load, so a new role shows at once. */
export async function whoAmI(request: NextRequest): Promise<Me | NextResponse> {
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  const clock = readClock(request);
  if (!token || !clock) return signedOut();
  try {
    const response = await askGateway(request, "staff/me", { token });
    if (!response.ok) return relay(response);
    const { data } = (await response.json()) as { data: Omit<Me, "environment" | "clock"> };
    return { ...data, environment: process.env.APP_ENVIRONMENT ?? "development", clock: clockOf(clock) };
  } catch {
    return unreachable();
  }
}
