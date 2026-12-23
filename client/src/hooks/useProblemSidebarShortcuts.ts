"use client";

import { useEffect, type RefObject } from "react";

interface UseProblemSidebarShortcutsOptions {
  // true while a login / signup dialog is on top and owns the keyboard
  isDisabled: boolean;
  isFiltersOpen: boolean;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onOpenFilters: () => void;
  onCloseFilters: () => void;
  onClose: () => void;
}

/**
 * Keyboard shortcuts of the Problem List sidebar:
 *   Esc    closes the filters first, then the sidebar
 *   /      jumps to the search box (unless you are already typing somewhere)
 *   Alt+F  opens the filters
 */
export function useProblemSidebarShortcuts({
  isDisabled,
  isFiltersOpen,
  searchInputRef,
  onOpenFilters,
  onCloseFilters,
  onClose,
}: UseProblemSidebarShortcutsOptions) {
  useEffect(() => {
    if (isDisabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // e.g. the search box just cleared itself with this same key press
        if (e.defaultPrevented) return;

        e.preventDefault();
        if (isFiltersOpen) onCloseFilters();
        else onClose();
        return;
      }

      // e.code so it also works on layouts where Alt + letter types a symbol
      if (
        e.code === "KeyF" &&
        e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.shiftKey
      ) {
        e.preventDefault();
        if (!e.repeat && !isFiltersOpen) onOpenFilters();
        return;
      }

      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const isTyping =
          !!target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.isContentEditable);

        if (isTyping) return;

        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isDisabled,
    isFiltersOpen,
    searchInputRef,
    onOpenFilters,
    onCloseFilters,
    onClose,
  ]);
}
