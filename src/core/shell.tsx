"use client";
import { LogOut, Menu as MenuIcon, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun, X, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { SWRConfig } from "swr";
import { Banner, Blocked, nav, NavCount, useHidden } from "@/nav";
import { site } from "@/site";
import { ActionProvider } from "./action";
import { local, toSignIn } from "./api";
import { THEME_COOKIE } from "./cookie";
import { SWR_OPTIONS } from "./data";
import { humanize } from "./format";
import { PageSearch } from "./search";
import { SessionProvider, useSession } from "./session";
import { CrumbSlot, cx, Empty, initials, useMarker } from "./ui";
import { roleName } from "./words";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  permission: string;
  /** Heading above this item and those that follow. */
  group?: string;
}
export function Shell({ children }: { children: ReactNode }) {
  return (
    <SWRConfig value={SWR_OPTIONS}>
      <SessionProvider
        blocked={<Blocked />}
        loading={
          <div role="status" className="grid min-h-dvh place-items-center text-muted">
            Loading
          </div>
        }
      >
        <ActionProvider>
          <Frame>{children}</Frame>
        </ActionProvider>
      </SessionProvider>
    </SWRConfig>
  );
}
const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
const PANEL = "panel border border-panel-line bg-surface shadow-card";
const ROUND = "grid size-10 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-sunken hover:text-ink";
const FOOT = "flex h-[2.625rem] items-center gap-3 rounded-full px-3 font-medium text-muted transition-colors hover:bg-sunken hover:text-ink";
const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);
const NARROW = "travls_menu_narrow";
/** Storage can be switched off in the browser. Then the menu starts narrow every time. */
function readNarrow() {
  try {
    return localStorage.getItem(NARROW) !== "0";
  } catch {
    return true;
  }
}
function keepNarrow(narrow: boolean) {
  try {
    localStorage.setItem(NARROW, narrow ? "1" : "0");
  } catch {}
}

function Frame({ children }: { children: ReactNode }) {
  const { me, can } = useSession();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && readNarrow());
  const [searching, setSearching] = useState(false);
  const [tip, setTip] = useState<{ text: string; top: number; left: number } | null>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const close = useRef<HTMLButtonElement>(null);
  const hidden = useHidden();
  const allowed = nav.filter((item) => can(item.permission));
  const items = allowed.filter((item) => !hidden.includes(item.href));
  const here = nav.find((item) => isActive(path, item.href));
  const [list, marker] = useMarker<HTMLUListElement, HTMLLIElement>(here?.href);
  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [open]);
  useEffect(() => {
    const find = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      e.preventDefault();
      // Never on top of a question that waits for an answer.
      if (!document.querySelector("dialog[open]")) setSearching(true);
    };
    window.addEventListener("keydown", find);
    return () => window.removeEventListener("keydown", find);
  }, []);
  return (
    <CrumbSlot value={slot}>
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-gold focus:px-3 focus:py-2 focus:text-on-gold">
        Skip to the content
      </a>
      {searching && <PageSearch items={items} onClose={() => setSearching(false)} />}
      <div aria-hidden onClick={() => setOpen(false)} className={cx("fixed inset-0 z-30 bg-black/55 transition-opacity duration-300 lg:hidden", !open && "pointer-events-none opacity-0")} />
      <header className="bar sticky top-0 z-20 flex h-[5.5rem] items-center gap-3 px-4 backdrop-blur-[6px] sm:px-6">
        <button type="button" aria-expanded={open} onClick={() => setOpen(true)} className={cx(PANEL, "grid size-12 shrink-0 place-items-center rounded-full lg:hidden")}>
          <MenuIcon aria-hidden className="size-5" />
          <span className="sr-only">Open the menu</span>
        </button>
        {/* Dark in both themes, because the gold logo needs a dark ground. */}
        <Link href={items[0]?.href ?? "/"} className="flex h-14 shrink-0 items-center gap-3 rounded-full border border-coal-line bg-coal px-6 max-sm:h-12 max-sm:px-4">
          <Image src="/brand-logo.png" alt="TRAVLS" width={304} height={49} className="h-auto w-[7.25rem] max-sm:w-20" priority unoptimized />
          <span className="border-l border-white/20 pl-3 text-[13px] text-coal-text max-md:hidden">{site.name}</span>
        </Link>
        <div ref={setSlot} className="min-w-0 flex-1 px-2 max-sm:invisible" />
        {me.environment !== "production" && (
          <span className="rounded-full bg-warn-soft px-2.5 py-0.5 text-xs leading-5 font-medium text-warn max-sm:hidden">{humanize(me.environment)}</span>
        )}
        <button
          type="button"
          onClick={() => setSearching(true)}
          title={`Search pages (${isMac() ? "⌘K" : "Ctrl K"})`}
          aria-label="Search pages"
          className={cx(PANEL, "grid size-14 shrink-0 place-items-center rounded-full text-muted transition-colors hover:text-ink max-sm:size-12")}
        >
          <Search aria-hidden className="size-5" />
        </button>
        <div className={cx(PANEL, "flex h-14 max-w-64 items-center gap-3 rounded-full pr-6 pl-2 max-sm:hidden")}>
          <span aria-hidden className="grid size-10 shrink-0 place-items-center gold rounded-full font-semibold">
            {initials(me.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate leading-5 font-medium">{me.name}</p>
            <p className="truncate text-xs leading-4 text-muted">{roleName(me.role)}</p>
          </div>
        </div>
      </header>
      <div className={cx("lg:grid lg:gap-5 lg:px-6 lg:transition-[grid-template-columns] lg:duration-500 lg:ease-[var(--ease)]", narrow ? "lg:grid-cols-[3.75rem_minmax(0,1fr)]" : "lg:grid-cols-[14.5rem_minmax(0,1fr)]")}>
        <aside
          className={cx(
            "flex min-w-0 flex-col gap-4 max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-40 max-lg:w-[17rem] max-lg:bg-bg max-lg:p-4 lg:sticky lg:top-[5.5rem] lg:h-[calc(100dvh-5.5rem)] lg:pb-5",
            // Visible at once when it opens, because the focus moves into it. Hidden only after it has left.
            "max-lg:duration-400 max-lg:ease-[var(--ease)]",
            open ? "max-lg:transition-[translate]" : "max-lg:invisible max-lg:-translate-x-full max-lg:transition-[translate,visibility]",
          )}
        >
          <div className="flex items-center justify-between pl-2 lg:hidden">
            <div className="min-w-0">
              <p className="truncate font-medium">{me.name}</p>
              <p className="truncate text-[13px] text-muted">{roleName(me.role)}</p>
            </div>
            <button ref={close} type="button" aria-label="Close the menu" onClick={() => setOpen(false)} className={ROUND}>
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <ThemeSwitch narrow={narrow} />
          <nav aria-label="Main" onScroll={() => setTip(null)} className={cx(PANEL, "min-h-0 overflow-y-auto rounded-[1.875rem] p-2 [scrollbar-width:none]")}>
            <ul ref={list} className="relative grid grid-cols-[minmax(0,1fr)] gap-1">
              <li ref={marker} aria-hidden role="presentation" className="marker gold rounded-full shadow-[0_6px_14px_-5px_rgb(234_179_8/0.7)]" />
              {items.map((item, i) => {
                const active = item === here;
                const show = (e: { currentTarget: HTMLElement }) => {
                  if (!narrow) return;
                  const box = e.currentTarget.getBoundingClientRect();
                  setTip({ text: item.label, top: box.top + box.height / 2, left: box.right + 14 });
                };
                const hide = () => setTip(null);
                return (
                  <li key={item.href}>
                    {item.group && item.group !== items[i - 1]?.group && (
                      <p className={cx("px-3.5 pt-3 pb-1 text-[13px] text-muted", narrow && "lg:mx-2 lg:mt-1 lg:mb-2 lg:h-px lg:overflow-hidden lg:bg-line lg:p-0 lg:text-transparent")}>{item.group}</p>
                    )}
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      data-chosen={active ? "" : undefined}
                      onClick={() => {
                        setOpen(false);
                        hide();
                      }}
                      onPointerEnter={show}
                      onPointerLeave={hide}
                      onFocus={show}
                      onBlur={hide}
                      className={cx(
                        "relative flex h-[2.625rem] items-center gap-3 rounded-full px-3 font-medium -outline-offset-2 transition-colors",
                        active ? "text-on-gold" : "text-muted hover:bg-sunken hover:text-ink",
                      )}
                    >
                      <item.icon aria-hidden className="size-[18px] shrink-0" strokeWidth={1.9} />
                      <span className={cx("flex-1 truncate", narrow && "lg:sr-only")}>{item.label}</span>
                      <span className={cx("contents", narrow && "lg:absolute lg:-top-1 lg:-right-1 lg:block")}>
                        <NavCount href={item.href} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className={cx(PANEL, "mt-auto grid shrink-0 gap-1 rounded-[1.875rem] p-2")}>
            <button
              type="button"
              title={narrow ? "Show the names" : undefined}
              onClick={() => {
                setNarrow(!narrow);
                keepNarrow(!narrow);
                setTip(null);
              }}
              className={cx(FOOT, "max-lg:hidden")}
            >
              {narrow ? <PanelLeftOpen aria-hidden className="size-[18px] shrink-0" /> : <PanelLeftClose aria-hidden className="size-[18px] shrink-0" />}
              <span className={cx("truncate", narrow && "lg:sr-only")}>{narrow ? "Show the names" : "Only icons"}</span>
            </button>
            <button type="button" title={narrow ? "Sign out" : undefined} onClick={() => void signOut()} className={FOOT}>
              <LogOut aria-hidden className="size-[18px] shrink-0" />
              <span className={cx("truncate", narrow && "lg:sr-only")}>Sign out</span>
            </button>
          </div>
        </aside>
        {tip && (
          <div aria-hidden style={{ top: tip.top, left: tip.left }} className="pointer-events-none fixed z-40 -translate-y-1/2 animate-[appear_0.15s_ease-out] rounded-md bg-coal px-3 py-1.5 text-[13px] font-medium text-white shadow-lg max-lg:hidden">
            {tip.text}
          </div>
        )}
        <div className="min-w-0">
          <Banner />
          <main id="content" className="mx-auto max-w-[96rem] px-4 pb-8 sm:px-6 lg:px-0">
            {items.length === 0 ? (
              <Empty title="Your role gives no access here">Ask a colleague who manages staff.</Empty>
            ) : here && !allowed.includes(here) ? (
              <Empty title="Your role does not include this page">Choose another page in the menu.</Empty>
            ) : (
              children
            )}
          </main>
        </div>
      </div>
    </CrumbSlot>
  );
}
async function signOut() {
  // Only when the cookies are gone is this browser signed out, so a failure must not look like success.
  try {
    await local.signOut();
    toSignIn(false);
  } catch {
    window.alert("Signing out did not work. Check your connection and try again.");
  }
}
function applyTheme(dark: boolean) {
  const theme = dark ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=strict`;
}
function openFrom(x: number, y: number, change: () => void) {
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const { ready } = document.startViewTransition(change);
  const open = () =>
    document.documentElement.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
      { duration: 550, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
    );
  // The browser can skip it, for example in a hidden tab. The theme has changed all the same.
  ready.then(open, () => undefined);
}
function ThemeSwitch({ narrow }: { narrow: boolean }) {
  const [dark, setDark] = useState(() => typeof document !== "undefined" && document.documentElement.dataset.theme === "dark");
  const [list, marker] = useMarker<HTMLDivElement>(String(dark));
  return (
    <div ref={list} role="group" aria-label="Theme" className={cx(PANEL, "relative grid shrink-0 grid-cols-2 gap-1 rounded-[1.875rem] p-2", narrow && "lg:grid-cols-1")}>
      <span ref={marker} aria-hidden className="marker rounded-full bg-sunken" />
      {([false, true] as const).map((option) => {
        const Icon = option ? Moon : Sun;
        const text = option ? "Dark" : "Light";
        return (
          <button
            key={text}
            type="button"
            aria-pressed={dark === option}
            data-chosen={dark === option ? "" : undefined}
            title={`${text} theme`}
            onClick={(e) => {
              if (option === dark) return;
              const box = e.currentTarget.getBoundingClientRect();
              const change = () => {
                applyTheme(option);
                flushSync(() => setDark(option));
              };
              // The other theme opens as a circle from this button, where the browser can do that.
              if (typeof document.startViewTransition === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches) openFrom(box.left + box.width / 2, box.top + box.height / 2, change);
              else change();
            }}
            className={cx("relative flex h-10 items-center justify-center gap-2 rounded-full font-medium transition-colors", dark === option ? "text-ink" : "text-muted hover:text-ink")}
          >
            <Icon aria-hidden className="size-[18px]" />
            <span className={cx(narrow && "lg:sr-only")}>{text}</span>
          </button>
        );
      })}
    </div>
  );
}
