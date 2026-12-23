"use client";

import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useUserStore } from "@/features/userStore";
import { useUrlDialogStore } from "@/features/urlDialogStore";
import { URL_DIALOG_CONFIG } from "@/lib/urlDialog/urlDialogConfig";
import {
  URL_DIALOG_IDS,
  UrlDialogChange,
  UrlDialogId,
} from "@/lib/urlDialog/urlDialogTypes";
import {
  buildUrlDialogUrl,
  parseUrlDialogParam,
} from "@/lib/urlDialog/urlDialogUrl";
import { replaceUrlDialogUrl } from "@/lib/urlDialog/urlDialogHistory";
import { consumeUrlDialogUrlWrite } from "@/lib/urlDialog/urlDialogUrlWrites";
import { shouldRestoreUrlDialog } from "@/lib/urlDialog/urlDialogRules";
import {
  clearUrlDialogEntry,
  readUrlDialogEntry,
} from "@/lib/urlDialog/urlDialogSession";

/**
 * Keeps the AI chat, chat share and share post dialogs in step with the URL
 * when the URL is changed by something OTHER than their own open/close
 * functions - a reload, a tab restored by the browser, Back/Forward, a
 * navigation that dropped the param. (Changes we make ourselves are
 * recognised and skipped, see urlDialogUrlWrites.ts.)
 *
 * For each dialog:
 *  - its param shows up -> the dialog comes back, but only if
 *    shouldRestoreUrlDialog() says so (a matching sessionStorage entry, the
 *    right sign-in state, the dialog it sits on top of is open), otherwise
 *    the param is removed and nothing opens,
 *  - its param disappears while the dialog is open -> the dialog closes,
 *  - its param has a value that isn't valid (a typo, an old link) -> it's
 *    just removed.
 *
 * The decision waits for hydration and the first auth check, so the AI chat
 * never loads its chat list before it knows whether the user is signed in
 * (and a share dialog never flashes up for someone who turns out to be a
 * guest). It's made once per arrival.
 *
 * This is the same job useAuthDialogUrlSync does for ?auth=, for dialogs that
 * can be open together. Mounted once, by UrlDialogSync in the root layout.
 */
export const useUrlDialogUrlSync = () => {
  const searchParams = useSearchParams();

  const { isHydrated, isCheckingUserAuth, isUserAuthenticated } =
    useUserStore();
  const isAuthResolved = isHydrated && !isCheckingUserAuth;

  // undefined = nothing looked at yet, so the very first run counts as a change.
  const previousValues = useRef<Partial<Record<UrlDialogId, string | null>>>(
    {},
  );
  // Outside arrivals that are waiting for hydration / the auth check.
  const pendingArrivals = useRef<Set<UrlDialogId>>(new Set());

  useEffect(() => {
    const getStore = () => useUrlDialogStore.getState();
    const paramsToRemove: UrlDialogChange[] = [];

    // URL_DIALOG_IDS is ordered so a dialog always comes after the one it
    // sits on top of: the chat is restored before the share dialog checks
    // for it.
    for (const dialog of URL_DIALOG_IDS) {
      const rawValue = searchParams.get(URL_DIALOG_CONFIG[dialog].param);
      const urlValue = parseUrlDialogParam(dialog, rawValue);

      // A value that isn't one of ours is removed whatever else happens.
      if (rawValue !== null && urlValue === null) {
        paramsToRemove.push({ dialog, value: null });
      }

      const urlChanged = previousValues.current[dialog] !== urlValue;
      previousValues.current[dialog] = urlValue;

      if (urlChanged) {
        pendingArrivals.current.delete(dialog);

        // Our own write catching up, or already showing what the URL says.
        if (
          consumeUrlDialogUrlWrite(dialog, urlValue) ||
          urlValue === (getStore().active[dialog]?.value ?? null)
        ) {
          continue;
        }

        // The param was removed from outside while the dialog was open.
        if (urlValue === null) {
          getStore().closeUrlDialogState(dialog);
          clearUrlDialogEntry(dialog);
          continue;
        }

        pendingArrivals.current.add(dialog);
      }

      if (
        !pendingArrivals.current.has(dialog) ||
        !isAuthResolved ||
        urlValue === null
      ) {
        continue;
      }
      pendingArrivals.current.delete(dialog);

      const entry = readUrlDialogEntry(dialog);
      const shouldRestore = shouldRestoreUrlDialog(dialog, urlValue, entry, {
        isUserAuthenticated,
        active: getStore().active,
      });

      if (shouldRestore && entry) {
        getStore().openUrlDialogState(dialog, urlValue, entry.data);
        continue;
      }

      clearUrlDialogEntry(dialog);
      paramsToRemove.push({ dialog, value: null });
    }

    if (paramsToRemove.length === 0) return;

    const { pathname, search, hash } = window.location;
    replaceUrlDialogUrl(
      buildUrlDialogUrl(pathname, search, paramsToRemove, hash),
    );
  }, [searchParams, isAuthResolved, isUserAuthenticated]);
};
