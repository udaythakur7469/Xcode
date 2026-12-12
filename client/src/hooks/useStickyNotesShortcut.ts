"use client";

import { useEffect, useRef } from "react";

/**
 * Alt + S runs `onTrigger` - the same action as clicking the Sticky Notes
 * button in the navbar. Uses event.code so it also works on layouts where
 * Alt + letter types a symbol instead of the letter.
 */
export function useStickyNotesShortcut(onTrigger: () => void) {
  // Kept in a ref so the listener is registered once but always calls the
  // latest handler
  const onTriggerRef = useRef(onTrigger);
  onTriggerRef.current = onTrigger;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat) return;
      if (e.code !== "KeyS") return;

      e.preventDefault();
      onTriggerRef.current();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
