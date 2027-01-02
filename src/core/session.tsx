"use client";
import { Clock3 } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import useSWR from "swr";
import { ApiError, local, onBlocked, onClock, renew, toSignIn } from "./api";
import { time } from "./format";
import type { Clock, Me } from "./types";
import { Button, ErrorNotice } from "./ui";

const MINUTE = 60_000;
interface Session {
  me: Me;
  can: (permission: string) => boolean;
  /** Asks the gateway again: roles can change at any time. */
  reload: () => Promise<void>;
}
const Context = createContext<Session | null>(null);
export function useSession(): Session {
  const session = useContext(Context);
  if (!session) throw new Error("useSession needs a SessionProvider");
  return session;
}

/** What this person may do. It only decides what is shown; the gateway checks every request. */
export function SessionProvider({ children, blocked, loading }: { children: ReactNode; blocked: ReactNode; loading: ReactNode }) {
  const { data: me, error, mutate } = useSWR<Me, ApiError>("/api/session");
  const [suspended, setSuspended] = useState(false);
  useEffect(() => onBlocked(() => setSuspended(true)), []);
  const reload = useCallback(async () => {
    await mutate().catch(() => undefined);
  }, [mutate]);
  if (suspended || error?.code === "TENANT_BLOCKED") return blocked;
  if (error && !me && error.status !== 401)
    return (
      <main className="mx-auto max-w-lg p-6 pt-24">
        <ErrorNotice error={error} retry={() => void mutate()} />
      </main>
    );
  if (!me) return loading;
  return (
    <Context value={{ me, reload, can: (permission) => me.permissions.includes(permission) }}>
      <SessionEnd clock={me.clock} />
      {children}
    </Context>
  );
}

/** Renews the session while somebody works, and warns before it ends. */
function SessionEnd({ clock: first }: { clock: Clock }) {
  const [clock, setClock] = useState(first);
  /** Difference between the clock of the server and of this computer. */
  const offset = useRef(0);
  const [warning, setWarning] = useState<{ at: number; idle: boolean } | null>(null);
  useEffect(() => {
    offset.current = clock.now - Date.now();
  }, [clock]);
  useEffect(() => onClock(setClock), []);
  useEffect(() => {
    let lastActive = Date.now();
    let working = false;
    const active = () => void (lastActive = Date.now());
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, active, { passive: true }));
    const check = async () => {
      if (working) return;
      working = true;
      try {
        const now = Date.now() + offset.current;
        const isActive = Date.now() - lastActive < 5 * MINUTE;
        const end = Math.min(clock.idleUntil, clock.endsAt);
        if (isActive && clock.accessUntil - now < 1.5 * MINUTE && clock.endsAt > now) {
          await renew();
        } else if (end - now < 5 * MINUTE) {
          // Another tab may have renewed it.
          const latest = await local.clock();
          const latestEnd = Math.min(latest.idleUntil, latest.endsAt);
          if (latest.idleUntil !== clock.idleUntil) setClock(latest);
          if (latestEnd <= latest.now) toSignIn();
          else setWarning(latestEnd - latest.now < 5 * MINUTE ? { at: latestEnd - offset.current, idle: latest.idleUntil < latest.endsAt } : null);
        } else setWarning(null);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) toSignIn();
      } finally {
        working = false;
      }
    };
    const timer = setInterval(() => void check(), 15_000);
    return () => {
      clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, active));
    };
  }, [clock]);
  if (!warning) return null;
  return (
    <div role="alert" className="pop fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-xl">
      <Clock3 aria-hidden className="size-5 text-warn" />
      <p className="min-w-0 flex-1">
        {warning.idle
          ? `You will be signed out at ${time(warning.at)}, because nothing happened for a while.`
          : `Your session ends at ${time(warning.at)}. Save your work and sign in again.`}
      </p>
      {warning.idle && (
        <Button tone="primary" onClick={() => void renew().then(() => setWarning(null), () => toSignIn())}>
          Stay signed in
        </Button>
      )}
    </div>
  );
}
