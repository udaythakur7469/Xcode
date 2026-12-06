"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useUserStore } from "@/features/userStore";
import { useAuthDialogStore } from "@/features/authDialogStore";
import { readAuthDialogNext } from "@/lib/authDialog/authDialogSession";
import { isSafeInternalPath } from "@/lib/authDialog/authDialogPath";

/**
 * What happens after a successful login or signup, once the dialog's
 * "successful · Redirecting in 3..." countdown has finished:
 *   1. re-confirm the session - with checkAuth(), or with the extra action
 *      the opener asked for instead (ResizablePanels' refetch calls
 *      checkAuth itself),
 *   2. go to the page the user was heading for, if the opener gave one (the
 *      interview pages do: "log in, then take me to that interview").
 *
 * The destination and the extra action are read right at the start, before
 * the first await: the dialog closes straight after this is called, and
 * closing clears them.
 */
export const useAuthDialogSuccess = () => {
  const router = useRouter();
  const checkAuth = useUserStore((state) => state.checkAuth);

  return useCallback(async () => {
    const onSuccess = useAuthDialogStore.getState().onSuccess;
    const next = readAuthDialogNext();

    try {
      await (onSuccess ?? checkAuth)();
    } catch {
      // The store has already recorded the outcome of the check.
    }

    if (isSafeInternalPath(next)) {
      router.push(next);
    }
  }, [checkAuth, router]);
};
