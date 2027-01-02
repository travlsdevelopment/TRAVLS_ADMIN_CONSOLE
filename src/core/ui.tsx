"use client";
import { Check, ChevronDown, ChevronLeft, Copy, Info, type LucideIcon, RefreshCw, TriangleAlert, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { ApiError } from "./api";
import type { Result } from "./data";
import { ago, dateTime } from "./format";
import { stateOf, type StateKind, type Tone } from "./words";

export const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(" ");

const BUTTON = {
  primary: "button-gold bg-gold text-on-gold",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-sunken",
  danger: "bg-bad text-surface hover:opacity-90",
  ghost: "text-muted hover:bg-sunken hover:text-ink",
};
export type ButtonTone = keyof typeof BUTTON;
export const buttonClass = (tone: ButtonTone = "secondary", small = false) =>
  cx(
    "inline-flex items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-all duration-200 not-disabled:not-aria-disabled:active:scale-[0.97] disabled:opacity-50 aria-disabled:opacity-50",
    small ? "min-h-8 px-2.5 py-1 text-[13px]" : "min-h-10 px-4 py-2",
    BUTTON[tone],
  );
export function Button({
  tone,
  small,
  busy,
  blocked,
  className,
  children,
  onClick,
  ...props
}: ComponentProps<"button"> & {
  tone?: ButtonTone;
  small?: boolean;
  busy?: boolean;
  /** Why this cannot be used. The button stays reachable, so that everybody can find out. */
  blocked?: string | false;
}) {
  return (
    <button
      type="button"
      title={blocked || undefined}
      {...props}
      disabled={busy || props.disabled}
      aria-disabled={blocked ? true : undefined}
      onClick={(e) => (blocked ? e.preventDefault() : onClick?.(e))}
      className={cx(buttonClass(tone, small), className)}
    >
      {busy && <RefreshCw aria-hidden className="size-4 animate-spin" />}
      {children}
      {blocked && <span className="sr-only"> ({blocked})</span>}
    </button>
  );
}
export const NOT_ALLOWED = "Your role does not include this";

/**
 * Moves the element with the class `marker` onto the chosen one of a list, which needs `position: relative`.
 * The first time, it is there at once.
 */
export function useMarker<L extends HTMLElement, M extends HTMLElement = HTMLSpanElement>(chosen: string | undefined) {
  const list = useRef<L>(null);
  const marker = useRef<M>(null);
  useLayoutEffect(() => {
    const box = list.current;
    const mark = marker.current;
    if (!box || !mark) return;
    const place = () => {
      const to = box.querySelector<HTMLElement>("[data-chosen]");
      if (!to) return void delete mark.dataset.ready;
      // Not `offsetLeft`: an item between them can have a position of its own.
      const [a, b] = [box.getBoundingClientRect(), to.getBoundingClientRect()];
      mark.style.width = `${b.width}px`;
      mark.style.height = `${b.height}px`;
      mark.style.transform = `translate(${b.left - a.left - box.clientLeft}px, ${b.top - a.top - box.clientTop}px)`;
      // Reading the place applies it, so that only later moves are animated.
      void mark.offsetWidth;
      mark.dataset.ready = "";
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(box);
    return () => watch.disconnect();
  }, [chosen]);
  return [list, marker] as const;
}

/** Opens a modal dialog. When it is taken away, a picture of it fades out in its place. */
export function useModal() {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      const picture = matchMedia("(prefers-reduced-motion: reduce)").matches ? null : pictureOf(dialog);
      dialog.close();
      // Before the next frame it is clear whether the dialog is really gone.
      if (picture) requestAnimationFrame(() => !dialog.isConnected && fadeOut(picture));
    };
  }, []);
  return ref;
}
function pictureOf(dialog: HTMLDialogElement): HTMLElement {
  const box = dialog.getBoundingClientRect();
  const picture = document.createElement("div");
  picture.className = dialog.className.replace(/\bpop\b/, "");
  // A copy has no typed text, so that is carried over. Secrets of password fields are not.
  const copy = dialog.cloneNode(true) as HTMLElement;
  const typed = dialog.querySelectorAll<HTMLInputElement>("input:not([type=password]), textarea, select");
  copy.querySelectorAll<HTMLInputElement>("input:not([type=password]), textarea, select").forEach((field, i) => (field.value = typed[i]?.value ?? ""));
  copy.querySelectorAll("[id]").forEach((part) => part.removeAttribute("id"));
  picture.append(...copy.childNodes);
  Object.assign(picture.style, { position: "fixed", zIndex: "60", margin: "0", display: "flex", left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  picture.inert = true;
  picture.ariaHidden = "true";
  return picture;
}
function fadeOut(picture: HTMLElement) {
  document.body.append(picture);
  const end = () => picture.remove();
  picture.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(8px) scale(0.97)" }], { duration: 170, easing: "ease-in", fill: "forwards" }).finished.then(end, end);
}

/** Pictures in `public/art`. All of them are decoration, so they have no text. */
export type ArtName =
  | "activity"
  | "api-keys"
  | "branding"
  | "cards"
  | "customers"
  | "float"
  | "lost"
  | "payments"
  | "plan"
  | "referrals"
  | "staff"
  | "verification"
  | "wallet"
  | "webhooks";
export const Art = ({ name, className }: { name: ArtName; className?: string }) => (
  <Image src={`/art/${name}.webp`} alt="" width={320} height={320} unoptimized className={cx("shrink-0 object-contain select-none", className)} />
);
/** A name as a round picture with its first letters. */
export const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return [words[0], words.length > 1 ? words.at(-1) : ""].map((w) => [...(w ?? "")][0] ?? "").join("").toUpperCase();
};
export const Avatar = ({ name }: { name: string | null }) => (
  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-gold-soft text-xs font-semibold text-link">
    {name ? initials(name) : "?"}
  </span>
);

/** Where the top bar shows the path to the page. */
export const CrumbSlot = createContext<HTMLElement | null>(null);
export function Crumbs({ items }: { items: Array<readonly [string, string?]> }) {
  const slot = useContext(CrumbSlot);
  if (!slot) return null;
  return createPortal(
    <nav aria-label="Path" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-2">
        {items.map(([label, href], i) => (
          <li key={i} className={cx("flex min-w-0 items-center gap-2", i < items.length - 1 && "hidden shrink-0 sm:flex")}>
            {i > 0 && (
              <span aria-hidden className="hidden text-line-strong sm:inline">
                /
              </span>
            )}
            {href ? (
              <Link href={href} className="text-muted hover:text-ink">
                {label}
              </Link>
            ) : (
              <span aria-current="page" className="truncate font-medium">
                {label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>,
    slot,
  );
}
export function PageHeader({
  title,
  crumbs,
  badge,
  art,
  children,
  actions,
}: {
  title: string;
  /** The pages above this one. */
  crumbs?: Array<readonly [string, string]>;
  badge?: ReactNode;
  art?: ArtName;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  const above = crumbs?.at(-1);
  return (
    <header className={cx("rise mb-6 flex flex-wrap justify-between gap-4", art ? "items-center" : "items-start")}>
      <Crumbs items={[...(crumbs ?? []), [title]]} />
      <div className={cx("flex min-w-0 items-center gap-4 sm:gap-5", art && "max-sm:basis-full")}>
        {art && (
          <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-xl hero shadow-card sm:size-[5.5rem]">
            <Art name={art} className="size-[82%]" />
          </span>
        )}
        <div className="max-w-2xl min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[28px] leading-9 font-semibold tracking-tight wrap-anywhere">{title}</h1>
            {badge}
          </div>
          {children && <p className={cx("text-muted", art ? "mt-1" : "mt-1.5")}>{children}</p>}
        </div>
      </div>
      {(actions || above) && (
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {above && (
            <Link href={above[1]} className={buttonClass()}>
              <ChevronLeft aria-hidden className="size-4" />
              Back
              <span className="sr-only"> to {above[0]}</span>
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
/** The heading of the first page, as a banner. */
export function Hero({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="rise relative isolate mb-5 flex min-h-60 flex-col items-start justify-center gap-5 overflow-hidden rounded-xl hero border border-panel-line bg-gold-soft px-5 py-7 shadow-card sm:px-9">
      <span aria-hidden className="absolute top-1/2 right-[-4rem] -z-10 size-[30rem] -translate-y-1/2 rounded-full bg-[radial-gradient(circle,var(--halo),transparent_68%)] max-sm:hidden" />
      <Image
        src="/art/hero.webp"
        alt=""
        width={1400}
        height={740}
        priority
        unoptimized
        className="fan absolute top-1/2 right-4 -z-10 h-[94%] w-auto max-w-none -translate-y-1/2 select-none max-md:right-[-7rem] max-sm:top-auto max-sm:right-[-5rem] max-sm:-bottom-3 max-sm:h-28 max-sm:translate-y-0"
      />
      <div className="max-w-xl min-w-0 md:max-w-[46%]">
        <h1 className="text-[32px] leading-10 font-semibold tracking-tight wrap-anywhere sm:text-[38px] sm:leading-[1.15]">{title}</h1>
        {children && <p className="mt-1.5">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
export function Card({
  title,
  about,
  actions,
  children,
  flush,
  className,
}: {
  title?: ReactNode;
  about?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  /** Content reaches the edges: tables and lists. */
  flush?: boolean;
  className?: string;
}) {
  return (
    <section className={cx("rise panel min-w-0 rounded-xl border border-panel-line bg-surface shadow-card", className)}>
      {(title || actions) && (
        <div className={cx("flex flex-wrap justify-between gap-3 px-5 pt-5", about ? "items-start" : "items-center", flush && "pb-5")}>
          <div className="max-w-2xl min-w-0">
            <h2 className="text-xl leading-7 font-semibold tracking-tight">{title}</h2>
            {about && <p className="text-[13px] text-muted">{about}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={flush ? "overflow-hidden rounded-b-xl border-t border-line first:rounded-t-xl first:border-0" : "p-5"}>{children}</div>
    </section>
  );
}

const TONES: Record<Tone, string> = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  info: "bg-info-soft text-info",
  plain: "bg-sunken text-muted",
};
export function Badge({ tone = "plain", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-sans text-xs leading-5 font-medium tracking-normal whitespace-nowrap", TONES[tone])}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}
export const None = ({ children = "–" }: { children?: ReactNode }) => <span className="text-muted">{children}</span>;
export function State({ kind, value }: { kind: StateKind; value: string | null | undefined }) {
  if (!value) return <Badge>{kind === "verification" ? "Not started" : "Unknown"}</Badge>;
  const [text, tone] = stateOf(kind, value);
  return <Badge tone={tone}>{text}</Badge>;
}
/** Local time; UTC on hover. */
export function When({ value, relative }: { value: string | null | undefined; relative?: boolean }) {
  if (!value) return <None />;
  return (
    <time dateTime={value} title={`${dateTime(value, "UTC")} UTC`} className="whitespace-nowrap">
      {relative ? ago(value) : dateTime(value)}
    </time>
  );
}
export function CopyButton({ value, label = "Copy", text }: { value: string; label?: string; text?: boolean }) {
  const [copied, setCopied] = useState(false);
  const Icon = copied ? Check : Copy;
  return (
    <button
      type="button"
      aria-label={text ? undefined : label}
      title={label}
      className={text ? buttonClass("secondary", true) : "rounded p-1 text-muted hover:bg-sunken hover:text-ink"}
      onClick={() =>
        void navigator.clipboard.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        })
      }
    >
      <Icon aria-hidden className={cx("size-3.5", copied && "text-ok")} />
      {text && (copied ? "Copied" : label)}
      {copied && (
        <span role="status" className="sr-only">
          Copied
        </span>
      )}
    </button>
  );
}
/** Short on screen, complete when copied. */
export function Id({ value, href }: { value: string | null | undefined; href?: string }) {
  if (!value) return <None />;
  const text = (
    <span className="font-mono text-[13px]" title={value}>
      {value.length > 14 ? `${value.slice(0, 8)}…${value.slice(-4)}` : value}
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1">
      {href ? <TextLink href={href}>{text}</TextLink> : text}
      <CopyButton value={value} label="Copy id" />
    </span>
  );
}
export const TextLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="font-medium text-link underline decoration-line-strong underline-offset-4 hover:decoration-current">
    {children}
  </Link>
);
export function CopyLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-md bg-sunken px-3 py-2">
      <span className="w-12 shrink-0 text-[13px] text-muted">{label}</span>
      <code className="min-w-0 flex-1 text-[13px] break-all">{value}</code>
      <CopyButton value={value} label={`Copy ${label.toLowerCase()}`} />
    </div>
  );
}
export function Facts({ items }: { items: Array<readonly [ReactNode, ReactNode] | false | "" | null | undefined> }) {
  return (
    <dl className="grid grid-cols-[fit-content(45%)_minmax(0,1fr)] gap-x-4 sm:grid-cols-[minmax(7rem,auto)_minmax(0,1fr)] sm:gap-x-6 gap-y-2.5">
      {items
        .filter((item) => !!item)
        .map(([label, value], i) => (
          <div key={i} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd className="min-w-0 wrap-anywhere">{value ?? <None />}</dd>
          </div>
        ))}
    </dl>
  );
}

export function Notice({
  tone = "info",
  title,
  children,
  action,
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const Icon = tone === "bad" || tone === "warn" ? TriangleAlert : tone === "ok" ? Check : Info;
  return (
    <div role={tone === "bad" ? "alert" : undefined} className={cx("rise flex gap-3 rounded-lg px-4 py-3", TONES[tone])}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1 text-ink">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className={title ? "mt-0.5" : undefined}>{children}</div>}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}
/** For pages of the console that open data of a partner. */
export const Recorded = () => (
  <p className="mb-4 flex items-center gap-2 text-[13px] text-muted">
    <Info aria-hidden className="size-3.5" />
    Opening this page is recorded.
  </p>
);
export function ErrorNotice({ error, retry }: { error: ApiError; retry?: () => void }) {
  const fields = error.fields;
  const wait = error.code === "RATE_LIMITED" ? Number(error.details.retryAfterSeconds) : 0;
  return (
    <Notice
      tone="bad"
      title={error.message}
      action={
        retry && (
          <Button small onClick={retry}>
            Try again
          </Button>
        )
      }
    >
      {wait > 0 && <p>Wait {wait} seconds.</p>}
      {fields.length > 0 && (
        <ul className="list-disc pl-5">
          {fields.map((f, i) => (
            <li key={i}>{[f.path, f.message].filter(Boolean).join(": ")}</li>
          ))}
        </ul>
      )}
      {error.requestId && error.status >= 500 && (
        <p className="flex items-center gap-1 text-[13px] text-muted">
          Request {error.requestId}
          <CopyButton value={error.requestId} label="Copy request id" />
        </p>
      )}
    </Notice>
  );
}
export function Empty({ title, children, action, art }: { title: string; children?: ReactNode; action?: ReactNode; art?: ArtName }) {
  return (
    <div className={cx("px-6 text-center", art ? "py-10" : "py-14")}>
      {art && <Art name={art} className="mx-auto mb-4 size-28" />}
      <p className="font-display text-base font-semibold">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-muted">{children}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
export function Loading({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="grid gap-4 p-5">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton h-4 rounded" style={{ width: `${92 - ((i * 17) % 40)}%` }} />
      ))}
    </div>
  );
}
/** Loading, failure or content. */
export function Load<T>({ from, children, rows }: { from: Pick<Result<T>, "data" | "error" | "refresh">; children: (data: T) => ReactNode; rows?: number }) {
  if (from.data !== undefined)
    return (
      <>
        {/* What was read before stays, but nobody should take it for the state of now. */}
        {from.error && (
          <div className="p-5">
            <ErrorNotice error={from.error} retry={() => void from.refresh()} />
          </div>
        )}
        {children(from.data)}
      </>
    );
  if (from.error)
    return from.error.code === "NOT_FOUND" ? (
      <Empty title="Not found" art="lost">It does not exist, or you may not see it.</Empty>
    ) : (
      <div className="p-5">
        <ErrorNotice error={from.error} retry={() => void from.refresh()} />
      </div>
    );
  return <Loading rows={rows} />;
}
export const RefreshButton = ({ from }: { from: Pick<Result<unknown>, "busy" | "refresh"> }) => (
  <Button onClick={() => void from.refresh()} disabled={from.busy}>
    <RefreshCw aria-hidden className={cx("size-4", from.busy && "animate-spin")} />
    Refresh
  </Button>
);
export function Choice<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: ReadonlyArray<readonly [T, string]>;
  onChange: (value: T) => void;
  label: string;
}) {
  const [list, marker] = useMarker<HTMLDivElement>(value);
  return (
    <div ref={list} role="group" aria-label={label} className="relative inline-flex flex-wrap gap-0.5 rounded-lg bg-sunken p-0.5">
      <span ref={marker} aria-hidden className="marker rounded-md bg-surface shadow-sm" />
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          data-chosen={key === value ? "" : undefined}
          onClick={() => onChange(key)}
          className={cx(
            "relative min-h-8 rounded-md px-3 py-1 font-medium transition-colors",
            key === value ? "text-ink" : "text-muted hover:text-ink",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
export function Select({
  label,
  value,
  onChange,
  options,
  all,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<readonly [string, string]>;
  all?: string;
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="text-muted">{label}</span>
      <select className="field w-auto" value={value} onChange={(e) => onChange(e.target.value)}>
        {all && <option value="">{all}</option>}
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Labeled({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => ReactNode;
}) {
  const id = useId();
  const about = hint || error ? `${id}-about` : undefined;
  return (
    <div className={cx("min-w-0", className)}>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      {children({ id, "aria-describedby": about, "aria-invalid": error ? true : undefined })}
      {about && (
        <p id={about} className={cx("mt-1 text-[13px]", error ? "text-bad" : "text-muted")}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
export function Switch({
  checked,
  onChange,
  label,
  about,
  disabled,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  label: string;
  about?: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-6 py-3">
      <div className="min-w-0">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        {about && (
          <div id={`${id}-about`} className="text-[13px] text-muted">
            {about}
          </div>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={about ? `${id}-about` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition-colors disabled:opacity-50",
          checked ? "border-ok bg-ok" : "border-field-line bg-sunken",
        )}
      >
        <span className={cx("absolute top-[3px] left-[3px] size-4 rounded-full transition-transform", checked ? "translate-x-5 bg-surface" : "bg-field-line")} />
      </button>
    </div>
  );
}

/** Native modal dialog: focus stays inside and Escape closes it. */
export function Dialog({
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  /** Without it, the dialog cannot be left by Escape. */
  onClose?: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const ref = useModal();
  const label = useId();
  return (
    <dialog
      ref={ref}
      aria-labelledby={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      // Browsers close it on a second Escape, whatever the page says.
      onKeyDown={(e) => e.key === "Escape" && (e.preventDefault(), onClose?.())}
      className={cx(
        "pop m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] flex-col rounded-xl border border-line bg-surface p-0 shadow-2xl open:flex",
        wide ? "max-w-3xl" : "max-w-lg",
      )}
    >
      <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
        <h2 id={label} className="text-lg font-semibold">
          {title}
        </h2>
        {onClose && (
          <button type="button" aria-label="Close" onClick={onClose} className="-mr-2 rounded p-1 text-muted hover:bg-sunken hover:text-ink">
            <X className="size-5" />
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-5">{children}</div>
      {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-sunken/50 px-6 py-3.5">{footer}</div>}
    </dialog>
  );
}

export interface MenuItem {
  label: string;
  about?: string;
  danger?: boolean;
  blocked?: string | false;
  onSelect: () => void;
}
export function Menu({ label, items }: { label: string; items: MenuItem[] }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [place, setPlace] = useState<{ top?: number; bottom?: number; right: number }>();
  return (
    <>
      <button ref={button} type="button" popoverTarget={id} className={buttonClass()}>
        {label}
        <ChevronDown aria-hidden className="size-4" />
      </button>
      <div
        id={id}
        popover="auto"
        style={{ top: "auto", bottom: "auto", left: "auto", ...place }}
        onBeforeToggle={() => {
          const box = button.current?.getBoundingClientRect();
          if (!box) return;
          const right = Math.max(8, document.documentElement.clientWidth - box.right);
          // About 60 pixels for each item. Opens upwards when there is no room below.
          const up = window.innerHeight - box.bottom < items.length * 60 + 24 && box.top > items.length * 60;
          setPlace(up ? { bottom: window.innerHeight - box.top + 6, right } : { top: box.bottom + 6, right });
        }}
        className="menu fixed m-0 w-72 rounded-lg border border-line bg-surface p-1.5 shadow-xl"
      >
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            aria-disabled={item.blocked ? true : undefined}
            onClick={() => {
              if (item.blocked) return;
              document.getElementById(id)?.hidePopover();
              item.onSelect();
            }}
            className={cx("block w-full rounded-md px-3 py-2 text-left transition-colors hover:bg-sunken aria-disabled:opacity-60")}
          >
            <span className={cx("block font-medium", item.danger && "text-bad")}>{item.label}</span>
            {(item.blocked || item.about) && <span className="block text-[13px] text-muted">{item.blocked || item.about}</span>}
          </button>
        ))}
      </div>
    </>
  );
}
/** Numbers side by side, inside a card. Every row is filled, however many there are. */
export function Tiles({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-3">{children}</div>;
}
export function Tile({
  label,
  value,
  note,
  tone,
  icon: Icon,
  lead,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  tone?: Tone;
  icon?: LucideIcon;
  /** The most important number: dark and wider. At most one in a group. */
  lead?: boolean;
}) {
  return (
    <div className={cx("flex min-w-0 flex-col justify-between gap-5 rounded-lg p-4", lead ? "lead grow-[2] basis-60" : "tile grow basis-36 border border-panel-line bg-sunken")}>
      <div className="flex items-center gap-2.5">
        {Icon && (
          <span className={cx("grid size-9 shrink-0 place-items-center rounded-md", lead ? "bg-black/35 text-gold" : "bg-surface text-muted")}>
            <Icon aria-hidden className="size-5" strokeWidth={1.8} />
          </span>
        )}
        <div className="min-w-0">
          <p className="font-medium">{label}</p>
          {note && <p className={cx("text-[13px]", lead ? "text-coal-text" : "text-muted")}>{note}</p>}
        </div>
      </div>
      <p
        className={cx(
          "reveal font-display leading-none font-medium tracking-tight wrap-anywhere",
          lead ? "text-[36px]" : "text-[28px]",
          !lead && tone === "warn" && "text-warn",
          !lead && tone === "bad" && "text-bad",
        )}
      >
        {value}
      </p>
    </div>
  );
}
/** Asks before a page with unsaved changes is left. */
export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const leave = (e: BeforeUnloadEvent) => e.preventDefault();
    const click = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (link && !window.confirm("Your changes are not saved. Leave this page?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", click, true);
    };
  }, [dirty]);
}
