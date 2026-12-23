"use client";

import { useEffect, useState } from "react";
import { PROBLEM_STATUS_REVEAL_MS } from "@/constants/problemList";
import { useProblemStore } from "@/features/problemStore";
import { useRefetchOnAuthChange } from "@/hooks/useRefetchOnAuthChange";

/**
 * Keeps the Problem List sidebar's data in step with what is happening
 * around it. Mount it once, inside the sidebar's list.
 *
 *  - Opening: the first ever open loads with skeleton rows. Every later
 *    open shows the rows from last time straight away and silently
 *    refreshes them (a submission may have changed a solved status).
 *  - Login / logout while open: the rows on screen are re-fetched and
 *    swapped in place, so filters, search and scroll position all stay.
 *  - Going back online after a failed request: retries automatically.
 *
 * Returns `isStatusRevealed`, true for a moment after logging in, so the
 * solved / attempted icons can pop in instead of just appearing.
 */
export function useProblemListLifecycle() {
  const error = useProblemStore((s) => s.navError);
  const loadFirstPage = useProblemStore((s) => s.loadNavFirstPage);
  const refresh = useProblemStore((s) => s.refreshNavList);
  const retry = useProblemStore((s) => s.retryNavList);

  const [isStatusRevealed, setIsStatusRevealed] = useState(false);

  // Runs once per open (the list mounts when the sidebar opens)
  useEffect(() => {
    if (useProblemStore.getState().navHasLoaded) {
      void refresh();
    } else {
      void loadFirstPage();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Signing in or out from a dialog while the sidebar is open. Unlike the
  // first load, this refresh swaps the rows in place instead of showing the
  // skeleton, so the filters, search text and scroll position stay as they are
  useRefetchOnAuthChange((isSignedIn) => {
    setIsStatusRevealed(isSignedIn);
    return refresh();
  });

  // The pop-in only lasts a moment
  useEffect(() => {
    if (!isStatusRevealed) return;

    const timeoutId = setTimeout(
      () => setIsStatusRevealed(false),
      PROBLEM_STATUS_REVEAL_MS,
    );
    return () => clearTimeout(timeoutId);
  }, [isStatusRevealed]);

  useEffect(() => {
    if (!error) return;

    const onOnline = () => void retry();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [error, retry]);

  return { isStatusRevealed };
}
