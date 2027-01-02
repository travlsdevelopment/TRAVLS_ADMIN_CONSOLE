import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE, CLOCK_COOKIE, COOKIE, REFRESH_COOKIE } from "./cookie";
import type { Clock } from "./types";

const GATEWAY_URL = (process.env.GATEWAY_URL ?? "http://127.0.0.1:7100").replace(/\/$/, "");
const PROXY_HOPS = Number(process.env.TRUSTED_PROXY_HOPS ?? 0);
const HOUR = 3_600_000;

export const ok = (data: unknown) =>
  NextResponse.json({ success: true, data }, { headers: { "cache-control": "no-store" } });
export const failure = (status: number, code: string, message: string) =>
  NextResponse.json(
    { success: false, error: { code, message, details: {} } },
    { status, headers: { "cache-control": "no-store" } },
  );
export const signedOut = () => failure(401, "UNAUTHENTICATED", "Sign in to continue.");

/** A browser names the page that sent a changing request. Other sites are turned away. */
export function wrongOrigin(request: NextRequest): NextResponse | undefined {
  const origin = request.headers.get("origin");
  if (origin && URL.canParse(origin) && new URL(origin).host === request.headers.get("host")) return;
  return failure(403, "WRONG_ORIGIN", "This request came from another site.");
}

/**
 * The address that our own proxy has seen. Everything further left was sent by the browser and can
 * be invented, so without a known proxy nothing is passed on.
 */
function clientAddress(request: NextRequest): string | undefined {
  if (!(PROXY_HOPS > 0)) return undefined;
  const seen = request.headers.get("x-forwarded-for")?.split(",").map((part) => part.trim()) ?? [];
  return seen.at(-PROXY_HOPS);
}

interface Options {
  method?: string;
  token?: string;
  body?: string;
}
/** One request to the gateway. Only the headers named here leave this server. */
export function askGateway(request: NextRequest, path: string, options: Options = {}): Promise<Response> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers["content-type"] = "application/json";
  const address = clientAddress(request);
  if (address) headers["x-forwarded-for"] = address;
  // The gateway recognizes the domain of a partner by this.
  const host = request.headers.get("host");
  if (host) headers["x-forwarded-host"] = host;
  return fetch(`${GATEWAY_URL}/api/v1/${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(60_000),
  });
}
export const unreachable = () =>
  failure(503, "GATEWAY_UNREACHABLE", "The TRAVLS backend is not responding. Try again in a moment.");

/** Hands an answer of the gateway on, without its other headers. */
export async function relay(upstream: Response): Promise<NextResponse> {
  const headers: Record<string, string> = { "cache-control": "no-store" };
  for (const name of ["content-type", "retry-after", "x-request-id"]) {
    const value = upstream.headers.get(name);
    if (value) headers[name] = value;
  }
  return new NextResponse(upstream.status === 204 ? null : await upstream.text(), {
    status: upstream.status,
    headers,
  });
}
export async function callGateway(request: NextRequest, path: string, options?: Options): Promise<NextResponse> {
  try {
    return await relay(await askGateway(request, path, options));
  } catch {
    return unreachable();
  }
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}
interface StoredClock {
  startedAt: number;
  renewedAt: number;
  accessUntil: number;
}
export function readClock(request: NextRequest): StoredClock | undefined {
  try {
    return JSON.parse(request.cookies.get(CLOCK_COOKIE)?.value ?? "") as StoredClock;
  } catch {
    return undefined;
  }
}
/** The gateway ends a session after 12 hours, or after 1 hour without renewal. */
export const clockOf = (stored: StoredClock): Clock => ({
  now: Date.now(),
  accessUntil: stored.accessUntil,
  idleUntil: stored.renewedAt + HOUR,
  endsAt: stored.startedAt + 12 * HOUR,
});
export function newClock(tokens: Tokens, startedAt = Date.now()): StoredClock {
  const now = Date.now();
  return { startedAt, renewedAt: now, accessUntil: now + tokens.expiresIn * 1000 };
}
/** Tokens go into cookies that page scripts cannot read. */
export function storeTokens(response: NextResponse, tokens: Tokens, clock: StoredClock): NextResponse {
  response.cookies.set(ACCESS_COOKIE, tokens.accessToken, { ...COOKIE, maxAge: tokens.expiresIn });
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, { ...COOKIE, maxAge: 3600 });
  response.cookies.set(CLOCK_COOKIE, JSON.stringify(clock), { ...COOKIE, maxAge: 12 * 3600 });
  return response;
}
export function clearTokens<T extends NextResponse>(response: T): T {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, CLOCK_COOKIE])
    response.cookies.set(name, "", { ...COOKIE, maxAge: 0 });
  return response;
}
/** Uses the refresh token up. Never call this twice with the same one: that ends the session. */
export async function renewTokens(request: NextRequest): Promise<Tokens | NextResponse> {
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return signedOut();
  const answer = await callGateway(request, "staff/auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refreshToken }),
  });
  return answer.ok ? readTokens(answer) : answer;
}
/** An answer without tokens must not become cookies that do not work. */
export async function readTokens(answer: NextResponse): Promise<Tokens | NextResponse> {
  const { data } = ((await answer.json().catch(() => null)) ?? {}) as { data?: Partial<Tokens> | null };
  const { accessToken, refreshToken, expiresIn } = data ?? {};
  return typeof accessToken === "string" && typeof refreshToken === "string" && typeof expiresIn === "number" ? { accessToken, refreshToken, expiresIn } : unreachable();
}
