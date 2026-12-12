"use client";

import { useCallback, useState, type RefObject } from "react";
import { PROBLEM_LIST_PAGE_JUMP } from "@/constants/problemList";
import type { ProblemListItem } from "@/types/problemList";

interface UseProblemListKeyboardNavOptions {
  items: ProblemListItem[];
  currentTitle: string | null;
  scrollRef: RefObject<HTMLElement | null>;
  onSelect: (item: ProblemListItem) => void;
  onLoadMore: () => void;
}

/**
 * Keyboard use of the Problem List rows (they carry `data-problem-row`):
 *   ArrowUp / ArrowDown   move one row (ArrowUp on the first row goes back
 *                         to the search box)
 *   PageUp / PageDown     jump a page
 *   Home / End            first / last row
 *   Enter / Space         open the focused problem
 *
 * Rows use a roving tabindex: exactly one row is a tab stop (the one that
 * last had focus, else the current problem, else the first row).
 */
export function useProblemListKeyboardNav({
  items,
  currentTitle,
  scrollRef,
  onSelect,
  onLoadMore,
}: UseProblemListKeyboardNavOptions) {
  const [anchorId, setAnchorId] = useState<number | null>(null);

  const currentItem = items.find((item) => item.title === currentTitle);
  const effectiveAnchorId = items.some((item) => item.id === anchorId)
    ? anchorId
    : (currentItem?.id ?? items[0]?.id ?? null);

  const getRowTabIndex = (id: number): 0 | -1 =>
    id === effectiveAnchorId ? 0 : -1;

  const handleRowFocus = useCallback(
    (item: ProblemListItem) => setAnchorId(item.id),
    [],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const rowElement = (e.target as HTMLElement).closest<HTMLElement>(
      "[data-problem-row]",
    );
    const container = scrollRef.current;
    if (!rowElement || !container) return;

    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const item = items.find(
        (candidate) => String(candidate.id) === rowElement.dataset.problemId,
      );
      if (item) onSelect(item);
      return;
    }

    const rows = Array.from(
      container.querySelectorAll<HTMLElement>("[data-problem-row]"),
    );
    const index = rows.indexOf(rowElement);
    let target: number;

    switch (e.key) {
      case "ArrowDown":
        target = index + 1;
        break;
      case "ArrowUp":
        target = index - 1;
        break;
      case "PageDown":
        target = index + PROBLEM_LIST_PAGE_JUMP;
        break;
      case "PageUp":
        target = index - PROBLEM_LIST_PAGE_JUMP;
        break;
      case "Home":
        target = 0;
        break;
      case "End":
        target = rows.length - 1;
        break;
      default:
        return;
    }
    e.preventDefault();

    // Up from the first row goes back to the search box
    if (target < 0 && e.key === "ArrowUp") {
      rowElement
        .closest("[data-problem-panel]")
        ?.querySelector<HTMLInputElement>("[data-problem-search]")
        ?.focus();
      return;
    }

    target = Math.min(Math.max(target, 0), rows.length - 1);
    rows[target]?.focus();

    // Close to the end of what is loaded: start fetching the next page
    if (rows.length - 1 - target < 3) onLoadMore();
  };

  return { handleKeyDown, handleRowFocus, getRowTabIndex };
}
