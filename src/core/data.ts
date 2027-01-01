"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import useSWR, { type SWRConfiguration } from "swr";
import useSWRInfinite from "swr/infinite";
import { type ApiError, get, query } from "./api";
import type { Page } from "./types";

/**
 * Many reads are written to the audit log. So nothing is loaded in the background: only on opening
 * a page, on "Refresh" and after a change.
 */
export const SWR_OPTIONS: SWRConfiguration = {
  fetcher: (path: string) => get(path),
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  shouldRetryOnError: false,
  dedupingInterval: 2_000,
};
export interface Result<T> {
  data: T | undefined;
  error: ApiError | undefined;
  busy: boolean;
  refresh: () => Promise<unknown>;
}
/** `null`: not yet, or not allowed. */
export function useData<T>(path: string | null): Result<T> {
  const { data, error, isValidating, mutate } = useSWR<T, ApiError>(path);
  return { data, error, busy: isValidating, refresh: () => mutate() };
}
export interface Pages<T> extends Result<T[]> {
  more?: () => void;
}
/** A list in pages. There is no total, only "more". */
export function usePages<T>(path: string | null, params: Record<string, string | undefined | null> = {}): Pages<T> {
  const { data, error, isValidating, mutate, size, setSize } = useSWRInfinite<Page<T>, ApiError>(
    (_, before: Page<T> | null) => {
      if (!path || (before && !before.next)) return null;
      return query(path, { ...params, after: before?.next });
    },
    { revalidateFirstPage: false },
  );
  return {
    data: data?.flatMap((page) => page.items),
    error,
    busy: isValidating,
    refresh: () => mutate(),
    more: data?.at(-1)?.next ? () => void setSize(size + 1) : undefined,
  };
}
/** Filters live in the address, so a filtered list can be shared and survives going back. */
export function useFilters<K extends string>(...names: K[]) {
  const search = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const values = Object.fromEntries(names.map((name) => [name, search.get(name) ?? ""])) as Record<K, string>;
  const set = (changes: Partial<Record<K, string>>) => {
    const next = { ...values, ...changes };
    router.replace(query(path, next), { scroll: false });
  };
  return [values, set] as const;
}
