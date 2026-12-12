"use client";

import { useEffect, type RefObject } from "react";

// What Tab is allowed to land on inside the trapped container
const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input:not([disabled]), [tabindex="0"]';

interface UseFocusTrapOptions {
  // Tab wrapping only runs while this is true (e.g. not under a dialog)
  isActive: boolean;
  // Element that receives focus when the container mounts
  initialFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * Keeps keyboard focus inside `containerRef` while it is open: focus moves
 * in on mount, Tab / Shift + Tab wrap around its edges, and focus goes back
 * to whatever had it before when the container unmounts.
 */
export function useFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
  { isActive, initialFocusRef }: UseFocusTrapOptions,
) {
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;

    // Not on touch devices, where it would pop the keyboard open
    if (!window.matchMedia("(pointer: coarse)").matches) {
      initialFocusRef?.current?.focus({ preventScroll: true });
    }

    return () => previouslyFocused?.focus?.({ preventScroll: true });
  }, [initialFocusRef]);

  useEffect(() => {
    if (!isActive) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;

      const container = containerRef.current;
      if (!container) return;

      const focusable = Array.from(
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter(
        (element) =>
          element.offsetParent !== null || element === document.activeElement,
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (!container.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [containerRef, isActive]);
}
