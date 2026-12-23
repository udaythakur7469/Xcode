"use client";

import { useEffect, useRef } from "react";
import { useUserStore } from "@/features/userStore";

/**
 * For a component that loads data tied to WHO is signed in (the problem list's
 * solved marks, the calendar, the revision queue, ...). Those fetches run once
 * when the component mounts, so signing in, signing up or logging out from a
 * dialog while the page is open used to leave the old user's - or the guest's -
 * data on screen until a reload.
 *
 * Calls `refetch(isSignedIn)` whenever the signed-in state changes while the
 * component is mounted. It does NOT run on mount (the component's own effect
 * still does that), and it compares against the state this component last saw,
 * so nothing happens unless the state really changed.
 *
 * `refetch` should be the same store action the first load uses, so the loading
 * skeleton and the error message behave exactly as they do on a fresh page. It
 * can return a promise; a rejection is swallowed here because the store has
 * already recorded the error where the component shows it.
 */
export const useRefetchOnAuthChange = (
  refetch: (isSignedIn: boolean) => unknown,
) => {
  const isUserAuthenticated = useUserStore((state) => state.isUserAuthenticated);

  const lastSeenAuthState = useRef(isUserAuthenticated);
  // Always the latest callback, so it sees the component's current page,
  // filters and so on without this effect depending on them.
  const latestRefetch = useRef(refetch);
  latestRefetch.current = refetch;

  useEffect(() => {
    if (lastSeenAuthState.current === isUserAuthenticated) return;
    lastSeenAuthState.current = isUserAuthenticated;

    void (async () => {
      try {
        await latestRefetch.current(isUserAuthenticated);
      } catch {
        // Already recorded by the store's own error state.
      }
    })();
  }, [isUserAuthenticated]);
};
