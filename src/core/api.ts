import { site } from "@/site";
import type { Clock } from "./types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
    readonly requestId?: string,
  ) {
    super(message);
  }
  /** Nobody answered, so a change may or may not have happened. */
  get unknownOutcome(): boolean {
    // Other codes with a status above 500 were written by the backend, and then nothing has changed.
    return this.status === 0 || /^(INTERNAL_ERROR|GATEWAY_UNREACHABLE|HTTP_5\d\d)$/.test(this.code);
  }
  get fields(): Array<{ path: string; message: string }> {
    const { fields } = this.details;
    return Array.isArray(fields) ? (fields as Array<{ path: string; message: string }>) : [];
  }
}

async function send<T>(method: string, url: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "NO_CONNECTION", "There is no connection. Check your network.");
  }
  const answer = (await response.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: { code: string; message: string; details?: Record<string, unknown> };
    meta?: { requestId?: string };
  } | null;
  if (response.ok && answer?.success) return answer.data as T;
  throw new ApiError(
    response.status,
    answer?.error?.code ?? `HTTP_${response.status}`,
    answer?.error?.message ?? "Something went wrong.",
    answer?.error?.details,
    answer?.meta?.requestId ?? response.headers.get("x-request-id") ?? undefined,
  );
}

const clockListeners = new Set<(clock: Clock) => void>();
export function onClock(listener: (clock: Clock) => void): () => void {
  clockListeners.add(listener);
  return () => void clockListeners.delete(listener);
}
/** Set after a renewal without an answer. The token may be used up, and using it twice ends the session. */
let renewalLost = false;

/**
 * A refresh token works once, so only one tab renews at a time. The others wait, and then find the
 * fresh cookies that the first one has got.
 */
export async function renew(): Promise<Clock> {
  if (renewalLost) throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  const run = async (): Promise<Clock> => {
    try {
      const clock = await send<Clock>("POST", "/api/session/refresh");
      clockListeners.forEach((tell) => tell(clock));
      return clock;
    } catch (error) {
      if (error instanceof ApiError && error.unknownOutcome) renewalLost = true;
      throw error;
    }
  };
  return navigator.locks ? await navigator.locks.request(`travls-${site.id}-renew`, run) : run();
}
export function toSignIn(ended = true): void {
  const next = window.location.pathname + window.location.search;
  // A full load on purpose: it drops everything this page has read.
  window.location.assign(ended ? `/login?ended=1&next=${encodeURIComponent(next)}` : "/login");
}

const blockedListeners = new Set<() => void>();
/** The company can be suspended at any time, also while somebody works. */
export function onBlocked(tell: () => void): () => void {
  blockedListeners.add(tell);
  return () => void blockedListeners.delete(tell);
}

/** `background`: nobody asked for it, so it must not keep the session alive. */
async function backend<T>(method: string, path: string, body?: unknown, background = false): Promise<T> {
  const url = path.startsWith("/") ? path : `/api/gateway/${path}`;
  const signedOut = (error: unknown) => error instanceof ApiError && error.status === 401;
  try {
    return await send<T>(method, url, body);
  } catch (error) {
    if (error instanceof ApiError && error.code === "TENANT_BLOCKED") blockedListeners.forEach((tell) => tell());
    if (!signedOut(error) || background) throw error;
  }
  // The gateway refuses before it does anything, so repeating a change is safe here.
  try {
    await renew();
    return await send<T>(method, url, body);
  } catch (error) {
    if (signedOut(error)) toSignIn();
    throw error;
  }
}
export const get = <T>(path: string) => backend<T>("GET", path);
export const getInBackground = <T>(path: string) => backend<T>("GET", path, undefined, true);
export const post = <T>(path: string, body: unknown) => backend<T>("POST", path, body);
export const put = <T>(path: string, body: unknown) => backend<T>("PUT", path, body);
export const patch = <T>(path: string, body: unknown) => backend<T>("PATCH", path, body);
/** Routes of this website that work without a session. */
export const local = {
  signIn: (body: Record<string, string>) => send<null>("POST", "/api/session", body),
  signOut: () => send<null>("DELETE", "/api/session"),
  clock: () => send<Clock>("GET", "/api/session/clock"),
  openInvitation: (token: string) =>
    send<{ email: string; authenticator: { secret: string; uri: string } }>("POST", "/api/invitation/open", { token }),
  acceptInvitation: (body: { token: string; password: string; code: string }) =>
    send<{ email: string }>("POST", "/api/invitation/accept", body),
};
export const query = (path: string, params: Record<string, string | undefined | null>) => {
  const given = Object.entries(params).filter((p): p is [string, string] => !!p[1]);
  return given.length ? `${path}?${new URLSearchParams(given)}` : path;
};
