"use client";
import { CornerDownLeft, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { NavItem } from "./shell";
import { cx, useModal } from "./ui";

/** Finds a page of the menu by name. It never asks the backend, so searching is not recorded. */
export function PageSearch({ items, onClose }: { items: NavItem[]; onClose: () => void }) {
  const dialog = useModal();
  const chosen = useRef<HTMLAnchorElement>(null);
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const words = text.trim().toLowerCase();
  const found = items.filter((item) => `${item.label} ${item.group ?? ""}`.toLowerCase().includes(words));
  useEffect(() => {
    void chosen.current?.scrollIntoView({ block: "nearest" });
  }, [at]);
  return (
    <dialog
      ref={dialog}
      aria-label="Search pages"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="pop mx-auto mt-[12vh] mb-auto max-h-[70dvh] w-[calc(100%-2rem)] max-w-lg flex-col overflow-hidden rounded-xl border border-line bg-surface p-0 shadow-2xl open:flex"
    >
      <div className="flex items-center gap-3 border-b border-line px-4 focus-within:shadow-[inset_0_-2px_0_var(--mark)]">
        <Search aria-hidden className="size-5 shrink-0 text-muted" />
        <input
          autoFocus
          role="combobox"
          aria-label="Search pages"
          aria-expanded
          aria-controls="page-search"
          aria-activedescendant={found[at] ? `page-search-${at}` : undefined}
          autoComplete="off"
          placeholder="Search pages"
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
          value={text}
          onChange={(e) => (setText(e.target.value), setAt(0))}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              if (found.length) setAt((at + (e.key === "ArrowDown" ? 1 : -1) + found.length) % found.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              // A real click, so that a page with unsaved changes can still ask first.
              chosen.current?.click();
            }
          }}
        />
        <kbd className="rounded border border-line px-1.5 text-xs text-muted">Esc</kbd>
      </div>
      <div id="page-search" role="listbox" aria-label="Pages" className="min-h-0 flex-1 overflow-y-auto p-2">
        {found.map((item, i) => (
          <Link
            key={item.href}
            id={`page-search-${i}`}
            ref={i === at ? chosen : undefined}
            role="option"
            aria-selected={i === at}
            tabIndex={-1}
            href={item.href}
            onClick={onClose}
            onPointerMove={() => setAt(i)}
            className={cx("flex min-h-11 items-center gap-3 rounded-md px-3 py-2 font-medium", i === at && "bg-sunken")}
          >
            <item.icon aria-hidden className="size-[18px] shrink-0 text-muted" strokeWidth={1.8} />
            <span className="flex-1">{item.label}</span>
            {i === at ? <CornerDownLeft aria-hidden className="size-4 text-muted" /> : <span className="text-[13px] font-normal text-muted">{item.group}</span>}
          </Link>
        ))}
      </div>
      {found.length === 0 && (
        <p role="status" className="px-4 pt-4 pb-8 text-center text-muted">
          No page has this name.
        </p>
      )}
    </dialog>
  );
}
