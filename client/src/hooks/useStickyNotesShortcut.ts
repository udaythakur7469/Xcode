"use client";

import { useEffect, useRef } from "react";

/**
 * Alt + S (or Alt + Shift + S) runs `onTrigger` - the same entry point as
 * the Sticky Notes button in the navbar.
 *
 * - Matches on the physical key (event.code) first, then falls back to
 *   event.key, so it works on layouts where Alt + letter types a symbol and
 *   on keyboards / remote sessions that report an empty code.
 * - Ctrl is not rejected: on layouts with an AltGr key the browser reports
 *   AltGr as Ctrl + Alt.
 * - Alt + Shift + S is a second binding for the same action, for setups
 *   where Alt + S alone is claimed by the browser, an extension or the OS.
 * - Listens in the capture phase on window, so nothing further down the
 *   tree (editor, dialogs, focus traps) can swallow the key first.
 * - Stays out of the way while the shortcuts dialog is open (it only
 *   highlights the matching row) and while an IME composition is running.
 */
export function useStickyNotesShortcut(onTrigger: () => void) {
  // Kept in a ref so the listener is registered once but always calls the
  // latest handler (and therefore sees the latest notes / dropdown state)
  const onTriggerRef = useRef(onTrigger);
  onTriggerRef.current = onTrigger;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.metaKey || e.repeat || e.isComposing) return;

      const isS = e.code === "KeyS" || e.key?.toLowerCase() === "s";
      if (!isS) return;

      if (document.querySelector('[data-shortcut-dialog][data-state="open"]'))
        return;

      e.preventDefault();
      onTriggerRef.current();
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);
}
