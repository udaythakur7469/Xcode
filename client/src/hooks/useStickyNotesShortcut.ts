"use client";

import { useEffect, useRef } from "react";

/**
 * Alt + S runs `onTrigger` - the same action as clicking the Sticky Notes
 * button in the navbar. Matches on event.code (with event.key as a fallback)
 * so it also works on layouts where Alt + letter types a symbol, and when
 * AltGr is reported as Ctrl + Alt.
 */
export function useStickyNotesShortcut(onTrigger: () => void) {
  // Kept in a ref so the listener is registered once but always calls the
  // latest handler
  const onTriggerRef = useRef(onTrigger);
  onTriggerRef.current = onTrigger;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Ctrl is deliberately not rejected: on layouts with an AltGr key,
      // browsers report AltGr as Ctrl + Alt, which would otherwise never match
      if (!e.altKey || e.metaKey || e.shiftKey || e.repeat) return;

      // e.code is the physical key; e.key is the fallback for keyboards,
      // remote sessions and virtual keyboards that report an empty code
      const isS = e.code === "KeyS" || e.key?.toLowerCase() === "s";
      if (!isS) return;

      // While the shortcuts dialog is open it only highlights the row for
      // this combo. Checking data-state="open" means a dialog that is closed
      // (or still fading out) can never block the shortcut
      if (document.querySelector('[data-shortcut-dialog][data-state="open"]'))
        return;

      e.preventDefault();
      onTriggerRef.current();
    };

    // Capture phase: nothing further down the tree (editor, dialogs, focus
    // traps) can swallow the key before it gets here
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);
}
