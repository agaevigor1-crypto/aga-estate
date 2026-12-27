"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CatalogCard, CatalogPage, CatalogPin } from "../lib/catalog-server";

async function load<T>(query: string, signal: AbortSignal): Promise<T> {
  const response = await fetch("/api/catalog?" + query, { signal });
  if (!response.ok) throw new Error("Catalog unavailable");
  return response.json() as Promise<T>;
}

function merge(current: CatalogCard[], added: CatalogCard[]) {
  const seen = new Set(current.map(({ id }) => id));
  return [...current, ...added.filter(({ id }) => !seen.has(id))];
}

/** Объявления приходят страницами: следующая запрашивается, когда посетитель до неё долистал. */
export function useCatalog(query: string, initial: { query: string; page: CatalogPage & { failed?: boolean } }) {
  const [state, setState] = useState<{ query: string; page: CatalogPage; failed: boolean }>({ ...initial, failed: Boolean(initial.page.failed) });
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const more = useRef<AbortController | null>(null);
  const current = state.query === query;

  useEffect(() => {
    if (current) return;
    more.current?.abort();
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      load<CatalogPage>(query, controller.signal)
        .then(page => setState({ query, page, failed: false }))
        .catch(() => { if (!controller.signal.aborted) setState({ query, page: { items: [], next: null, count: 0, exact: true }, failed: true }); });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, current, attempt]);

  useEffect(() => () => more.current?.abort(), []);

  const { next } = state.page;
  const loadMore = useCallback(() => {
    if (!current || next === null || (more.current && !more.current.signal.aborted)) return;
    const controller = new AbortController();
    more.current = controller;
    setLoadingMore(true);
    load<CatalogPage>(`${query}&offset=${next}`, controller.signal)
      .then(page => setState(previous => previous.query !== query ? previous : {
        ...previous, failed: false, page: { ...previous.page, items: merge(previous.page.items, page.items), next: page.next },
      }))
      .catch(() => { if (!controller.signal.aborted) setState(previous => ({ ...previous, failed: true })); })
      .finally(() => { if (more.current === controller) more.current = null; setLoadingMore(false); });
  }, [current, next, query]);

  const retry = useCallback(() => {
    if (next !== null) { loadMore(); return; }
    setState(previous => ({ ...previous, query: "\0retry", failed: false }));
    setAttempt(value => value + 1);
  }, [loadMore, next]);

  return { page: state.page, loading: !current, loadingMore, failed: current && state.failed, loadMore, retry };
}

/** Точки карты нужны только при открытой карте. */
export function useCatalogPins(query: string, open: boolean) {
  const [state, setState] = useState<{ query: string; pins: CatalogPin[] } | null>(null);
  useEffect(() => {
    if (!open || state?.query === query) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      load<{ pins: CatalogPin[] }>(query + "&view=pins", controller.signal)
        .then(({ pins }) => setState({ query, pins }))
        .catch(() => { if (!controller.signal.aborted) setState({ query, pins: [] }); });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, open, state?.query]);
  return open && state?.query === query ? state.pins : null;
}

/** Карточки по списку id: видимая область карты и избранное. */
export function useCards(ids: string[]) {
  const [cards, setCards] = useState<Map<string, CatalogCard | null>>(new Map());
  const missing = ids.filter(id => !cards.has(id)).slice(0, 100).join(",");
  useEffect(() => {
    if (!missing) return;
    const controller = new AbortController();
    load<{ items: CatalogCard[] }>("ids=" + missing, controller.signal).then(({ items }) => setCards(previous => {
      const next = new Map(previous);
      for (const id of missing.split(",")) next.set(id, null);
      for (const item of items) next.set(item.id, item);
      return next;
    })).catch(() => {});
    return () => controller.abort();
  }, [missing]);
  return { cards: useMemo(() => ids.flatMap(id => cards.get(id) ?? []), [ids, cards]), loading: missing !== "" };
}
