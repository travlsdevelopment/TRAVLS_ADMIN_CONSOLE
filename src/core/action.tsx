"use client";
import { CircleCheck, UsersRound } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ApiError, toApiError } from "./api";
import { toCents } from "./money";
import { useSession } from "./session";
import type { Pending } from "./types";
import { Button, CopyButton, cx, Dialog, ErrorNotice, Labeled, Notice, When } from "./ui";

export type Values = Record<string, string>;
export interface Field {
  name: string;
  label: string;
  hint?: ReactNode;
  /** `checks`: the chosen keys, with a space between them. `money`: dollars. */
  type?: "text" | "email" | "number" | "money" | "textarea" | "select" | "checks";
  options?: ReadonlyArray<readonly [value: string, text: string, about?: string]>;
  initial?: string;
  optional?: boolean;
  placeholder?: string;
  min?: number;
  max?: number;
  /** `money` only: 0.00 is allowed too. */
  zero?: boolean;
  /** `textarea` only: for keys and addresses, which are no sentences. */
  code?: boolean;
  /** Shown, checked and needed only then. */
  when?: (values: Values) => boolean;
  /** Returns what is wrong. */
  check?: (value: string, values: Values) => string | undefined;
}
export interface Secret {
  title: string;
  text: ReactNode;
  value: string;
}
export interface Action<T = unknown> {
  title: string;
  /** What will happen, and to whom. */
  text?: ReactNode;
  confirm: string;
  danger?: boolean;
  /** Has to be typed before the button works. */
  typed?: string;
  fields?: Field[];
  /** Such as old and new values, or an example with what was typed. */
  preview?: (values: Values) => ReactNode;
  /** A second person has to approve it. The backend decides; this only says so before. */
  second?: boolean;
  /** Every change has a reason, apart from the few that take none. */
  noReason?: boolean;
  wide?: boolean;
  send: (values: Values & { reason: string }) => Promise<T>;
  /** Loads again what has changed. Also after an answer that is not clear. */
  after?: (result?: T) => unknown;
  success?: string;
  secret?: (result: T) => Secret;
  /** Somebody else was faster. Opens the form again with the input and the new state. */
  onConflict?: (values: Values) => unknown;
  onError?: (error: ApiError, close: () => void) => ReactNode;
}
type Run = <T>(action: Action<T>) => void;
interface Actions {
  run: Run;
  say: (text: string) => void;
}
const Context = createContext<Actions | null>(null);
export function useActions(): Actions {
  const actions = useContext(Context);
  if (!actions) throw new Error("useActions needs an ActionProvider");
  return actions;
}
export const isPending = (result: unknown): result is Pending => !!result && typeof result === "object" && "approval" in result;

export function ActionProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<{ action: Action; key: number } | null>(null);
  const [said, setSaid] = useState<{ text: string; key: number } | null>(null);
  const key = useRef(0);
  const run = useCallback(<T,>(action: Action<T>) => setOpen({ action: action as unknown as Action, key: ++key.current }), []);
  const say = useCallback((text: string) => setSaid({ text, key: ++key.current }), []);
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), 5_000);
    return () => clearTimeout(timer);
  }, [said]);
  return (
    <Context value={{ run, say }}>
      {children}
      {open && <ActionDialog key={open.key} action={open.action} say={say} close={() => setOpen((now) => (now?.key === open.key ? null : now))} />}
      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
        {said && (
          <p key={said.text} className="toast flex items-center gap-2 rounded-full bg-coal px-4 py-2.5 font-medium text-white shadow-xl">
            <CircleCheck aria-hidden className="size-4 text-gold" />
            {said.text}
          </p>
        )}
      </div>
    </Context>
  );
}

function wrong(field: Field, values: Values): string | undefined {
  const value = values[field.name]?.trim() ?? "";
  if (!value) return field.optional ? undefined : field.type === "checks" ? "Choose at least one" : "This is needed";
  if (field.type === "money" && (toCents(value) === undefined || toCents(value)!.length > 15)) return "Write an amount such as 1250.00";
  if (field.type === "money" && !field.zero && toCents(value) === "0") return "It has to be more than zero";
  if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "This is no e-mail address";
  if (field.type === "number") {
    const n = Number(value);
    if (!Number.isInteger(n) || n < (field.min ?? 0) || n > (field.max ?? Infinity)) return `A whole number from ${field.min ?? 0} to ${field.max}`;
  } else if (field.type !== "money" && field.type !== "checks") {
    if (field.min && value.length < field.min) return `At least ${field.min} characters`;
    if (field.max && value.length > field.max) return `At most ${field.max} characters`;
  }
  return field.check?.(value, values);
}
const REASON: Field = { name: "reason", label: "Reason", type: "textarea", min: 3, max: 500, hint: "Stays in the history." };

function ActionDialog({ action, close, say }: { action: Action; close: () => void; say: (text: string) => void }) {
  const { reload } = useSession();
  const all = [...(action.fields ?? []), ...(action.noReason ? [] : [REASON])];
  const start = Object.fromEntries(all.map((f) => [f.name, f.initial ?? ""]));
  const [values, setValues] = useState<Values>(start);
  const fields = all.filter((f) => !f.when || f.when(values));
  const [typed, setTyped] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [locked, setLocked] = useState(0);
  const [pending, setPending] = useState<Pending["approval"] | null>(null);
  const [secret, setSecret] = useState<Secret | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!locked) return;
    const timer = setTimeout(() => setLocked(locked - 1), 1000);
    return () => clearTimeout(timer);
  }, [locked]);

  if (secret) return <SecretDialog {...secret} onClose={close} />;
  if (pending)
    return (
      <Dialog title="Waiting for a second person" onClose={close} footer={<Button tone="primary" onClick={close}>Close</Button>}>
        <Notice tone="info" title="Nothing has changed yet.">
          Somebody else has to approve this by <When value={pending.expiresAt} />. After that the request ends by itself.
        </Notice>
      </Dialog>
    );

  const dirty = typed !== "" || all.some((f) => values[f.name] !== start[f.name]);
  const leave = () => (busy ? undefined : dirty && !error?.unknownOutcome ? setAsking(true) : close());
  // These answers show that the state on the screen is old, so sending again makes no sense.
  const over = !!error && (error.unknownOutcome || /^(NOTHING_TO_CHANGE|APPROVAL_NOT_OPEN|INVALID_TRANSITION|VERSION_CONFLICT|APPROVAL_PENDING|FORBIDDEN|NOT_FOUND|ALREADY_ENDED|NOT_IN_REVIEW|KEY_NOT_ACTIVE)$/.test(error.code));

  async function send() {
    setShown(true);
    if (fields.some((f) => wrong(f, values)) || (action.typed && typed !== action.typed)) return;
    setBusy(true);
    setError(null);
    try {
      const trimmed = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]));
      const result = await action.send(trimmed as Values & { reason: string });
      void action.after?.(result);
      if (isPending(result)) return setPending(result.approval);
      if (action.secret) return setSecret(action.secret(result));
      close();
      say(action.success ?? "Saved");
    } catch (error) {
      const caught = toApiError(error);
      setError(caught);
      if (caught.code === "RATE_LIMITED") setLocked(Number(caught.details.retryAfterSeconds) || 10);
      if (caught.code === "FORBIDDEN") void reload();
      if (caught.unknownOutcome || /^(NOTHING_TO_CHANGE|APPROVAL_NOT_OPEN|INVALID_TRANSITION|NOT_FOUND|ALREADY_ENDED|NOT_IN_REVIEW|KEY_NOT_ACTIVE)$/.test(caught.code)) void action.after?.();
      if (caught.code === "VERSION_CONFLICT" && !action.onConflict) void action.after?.();
    } finally {
      setBusy(false);
    }
  }
  const refused = (name: string) => error?.fields.find((f) => f.path === name || f.path.startsWith(`${name}.`))?.message;
  const elsewhere = error?.fields.filter((e) => !fields.some((f) => e.path === f.name || e.path.startsWith(`${f.name}.`))) ?? [];
  return (
    <Dialog
      title={action.title}
      wide={action.wide}
      onClose={leave}
      footer={
        asking ? (
          <>
            <p className="mr-auto self-center font-medium">Close without sending?</p>
            <Button onClick={() => setAsking(false)}>Go on</Button>
            <Button tone="danger" onClick={close}>
              Close
            </Button>
          </>
        ) : over ? (
          error.code === "VERSION_CONFLICT" && action.onConflict ? (
            <Button
              tone="primary"
              busy={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await action.onConflict!(values);
                } catch (caught) {
                  setError(toApiError(caught));
                  setBusy(false);
                }
              }}
            >
              Show the new state
            </Button>
          ) : (
            <Button tone="primary" onClick={close}>
              Close
            </Button>
          )
        ) : (
          <>
            <Button onClick={leave} disabled={busy}>
              Cancel
            </Button>
            <Button tone={action.danger ? "danger" : "primary"} busy={busy} disabled={locked > 0} onClick={() => void send()}>
              {locked > 0 ? `Wait ${locked} s` : action.confirm}
            </Button>
          </>
        )
      }
    >
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!over && !busy && !locked) void send();
        }}
      >
        {action.text && <div>{action.text}</div>}
        {fields.map((field) => (
          <FieldInput
            key={field.name}
            field={field}
            value={values[field.name] ?? ""}
            error={(shown ? wrong(field, values) : undefined) ?? refused(field.name)}
            onChange={(value) => setValues((now) => ({ ...now, [field.name]: value }))}
          />
        ))}
        {action.preview?.(values)}
        {action.typed && (
          <Labeled
            label={
              <>
                Type <span className="font-mono">{action.typed}</span> to go on
              </>
            }
            error={shown && typed !== action.typed ? "This does not match" : undefined}
          >
            {(props) => <input {...props} className="field font-mono" autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} />}
          </Labeled>
        )}
        {action.second && !error && (
          <p className="flex items-start gap-2 text-muted">
            <UsersRound aria-hidden className="mt-0.5 size-4 shrink-0" />
            A second person has to approve this. Until then nothing changes.
          </p>
        )}
        {error &&
          (error.unknownOutcome ? (
            <Notice tone="bad" title="It is not clear whether this worked.">
              Do not send it again. The page behind this window shows the state as it is now.
              {error.requestId && (
                <p className="flex items-center gap-1 text-[13px] text-muted">
                  Request {error.requestId}
                  <CopyButton value={error.requestId} label="Copy request id" />
                </p>
              )}
            </Notice>
          ) : error.code === "VERSION_CONFLICT" ? (
            <Notice tone="warn" title="Somebody else changed this in the meantime.">
              {action.onConflict ? "Your input is kept." : "The new state is loaded, and your input is kept. Compare both, then send again."}
            </Notice>
          ) : (
            (action.onError?.(error, close) ?? <ErrorNotice error={elsewhere.length || !error.fields.length ? error : new ApiError(error.status, error.code, "Check the marked fields.")} />)
          ))}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}

function FieldInput({ field, value, error, onChange }: { field: Field; value: string; error?: string; onChange: (value: string) => void }) {
  if (field.type === "checks") {
    const chosen = value.split(" ").filter(Boolean);
    return (
      <fieldset>
        <legend className="mb-1.5 font-medium">{field.label}</legend>
        <div className="grid gap-px overflow-hidden rounded-md border border-line bg-line">
          {field.options?.map(([key, text, about]) => (
            <label key={key} className="flex cursor-pointer items-start gap-3 bg-surface px-3 py-2 hover:bg-sunken">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-[var(--mark)]"
                checked={chosen.includes(key)}
                onChange={(e) => onChange((e.target.checked ? [...chosen, key] : chosen.filter((k) => k !== key)).join(" "))}
              />
              <span>
                {text}
                {about && <span className="block text-[13px] text-muted">{about}</span>}
              </span>
            </label>
          ))}
        </div>
        {(error || field.hint) && <p className={cx("mt-1 text-[13px]", error ? "text-bad" : "text-muted")}>{error ?? field.hint}</p>}
      </fieldset>
    );
  }
  return (
    <Labeled label={field.optional ? `${field.label} (optional)` : field.label} hint={field.hint} error={error}>
      {(props) => {
        const common = {
          ...props,
          className: "field",
          value,
          placeholder: field.placeholder,
          autoComplete: "off",
          onChange: (e: { target: { value: string } }) => onChange(e.target.value),
        };
        if (field.type === "textarea") return <textarea {...common} className={cx("field", field.code && "font-mono text-[13px]")} spellCheck={!field.code} rows={field.code ? 5 : 3} />;
        if (field.type === "select")
          return (
            <select {...common}>
              <option value="" disabled>
                Choose
              </option>
              {field.options?.map(([key, text]) => (
                <option key={key} value={key}>
                  {text}
                </option>
              ))}
            </select>
          );
        if (field.type === "money")
          return (
            <div className="relative">
              <span aria-hidden className="absolute inset-y-0 left-3 flex items-center text-muted">
                $
              </span>
              <input {...common} inputMode="decimal" className="field pl-7" />
            </div>
          );
        return <input {...common} type={field.type === "email" ? "email" : "text"} inputMode={field.type === "number" ? "numeric" : undefined} />;
      }}
    </Labeled>
  );
}

/** Shows a secret once. It is only in the memory of this dialog. */
function SecretDialog({ title, text, value, onClose }: Secret & { onClose: () => void }) {
  return (
    <Dialog title={title} footer={<Button tone="primary" onClick={onClose}>I have stored it</Button>}>
      <Notice tone="warn" title="You see this only now.">
        {text}
      </Notice>
      <code className="mt-4 mb-3 block rounded-md bg-sunken p-3 text-[13px] break-all">{value}</code>
      <CopyButton value={value} text />
    </Dialog>
  );
}
