"use client";

import { useEffect, useRef, useCallback, type RefObject } from "react";

/**
 * Wires an IntersectionObserver to a sentinel div and calls `onLoadMore`
 * whenever it scrolls into view (and `hasMore` is true). Shared by
 * Attach the returned ref to a div placed at the end of the list.
 *
 * By default the viewport is the observer's root. When the list scrolls
 * inside its own container (e.g. the Problem List sidebar) pass that
 * container as `rootRef`, so the 200px look-ahead is measured against the
 * container and the next page starts loading before the user reaches the
 * end of it.
 */
export function useInfiniteScroll(
  hasMore: boolean,
  onLoadMore: () => void,
  rootRef?: RefObject<Element | null>,
) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(() => {
    if (hasMore) onLoadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMore, onLoadMore]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => entries[0].isIntersecting && load(),
      { root: rootRef?.current ?? null, rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [load, rootRef]);

  return sentinelRef;
}
