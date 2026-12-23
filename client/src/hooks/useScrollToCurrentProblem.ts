"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { ProblemListItem } from "@/types/problemList";

/**
 * Scrolls the Problem List so the problem that is open sits in the middle,
 * once per mount. Only possible when it is already among the loaded rows
 * (it carries `data-current-problem="true"`); fetching "around" an id isn't
 * worth a dedicated endpoint for this feature.
 */
export function useScrollToCurrentProblem(
  scrollRef: RefObject<HTMLElement | null>,
  items: ProblemListItem[],
  isLoading: boolean,
) {
  const hasScrolledRef = useRef(false);

  useEffect(() => {
    if (hasScrolledRef.current || isLoading || items.length === 0) return;
    hasScrolledRef.current = true;

    const container = scrollRef.current;
    const row = container?.querySelector<HTMLElement>(
      '[data-current-problem="true"]',
    );
    if (!container || !row) return;

    container.scrollTop = Math.max(
      0,
      row.offsetTop - container.clientHeight / 2 + row.offsetHeight / 2,
    );
  }, [scrollRef, items, isLoading]);
}
