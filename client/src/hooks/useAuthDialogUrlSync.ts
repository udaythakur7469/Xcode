"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useUserStore } from "@/features/userStore";
import { useAuthStore } from "@/features/authStore";
import {
  AUTH_DIALOG_PARAM,
  AuthDialogType,
} from "@/lib/authDialog/authDialogTypes";
import {
  buildAuthDialogUrl,
  parseAuthDialogParam,
} from "@/lib/authDialog/authDialogUrl";
import {
  clearAuthDialogSession,
  readAuthDialogSession,
} from "@/lib/authDialog/authDialogSession";
import { consumeAuthDialogUrlWrite } from "@/lib/authDialog/authDialogUrlWrites";
import { AUTH_OVER_SHARED_CHAT_ENABLED } from "@/lib/authDialog/authDialogConfig";

const SHARED_CHAT_PARAM = "sharedChat";

/**
 * Keeps the dialogs in step with the URL when the URL is changed by
 * something OTHER than openLogin()/closeAuthDialog() - a reload, a tab
 * restored by the browser, Back/Forward, a navigation that dropped the
 * param. (Changes we make ourselves are recognised and skipped, see
 * authDialogUrlWrites.ts.)
 *
 *  - ?auth=<type> shows up -> the dialog comes back, but only if all of this
 *    holds, otherwise the param is removed and nothing opens:
 *      * this tab has the matching sessionStorage note (a bookmark, an old
 *        history entry or a shared link has no note),
 *      * the sign-in state fits: logout needs a signed-in user, the others a
 *        signed-out one (so reloading right after logging in doesn't
 *        reopen the login dialog),
 *      * it isn't the shared-chat fallback case (see authDialogConfig.ts).
 *  - ?auth= disappears while a dialog is open -> the dialog closes.
 *  - ?auth= has a value that isn't one of the dialogs (a typo, an old link)
 *    -> it's just removed.
 *
 * The decision waits for hydration and the first auth check, so a dialog
 * never flashes up for someone who turns out to already be signed in. It's
 * made once per arrival: a later sign-in change (the login just succeeded,
 * the success countdown is playing) must not close the dialog it belongs to.
 */
export const useAuthDialogUrlSync = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { isHydrated, isCheckingUserAuth, isUserAuthenticated } =
    useUserStore();
  const isAuthResolved = isHydrated && !isCheckingUserAuth;

  const authParam = searchParams.get(AUTH_DIALOG_PARAM);
  const urlType = parseAuthDialogParam(authParam);
  const hasSharedChat = searchParams.has(SHARED_CHAT_PARAM);

  // undefined = nothing looked at yet, so the very first run counts as a change.
  const previousUrlType = useRef<AuthDialogType | null | undefined>(undefined);
  // An outside arrival that is waiting for hydration / the auth check.
  const isArrivalPending = useRef(false);

  useEffect(() => {
    const store = useAuthStore.getState();
    const urlChanged = previousUrlType.current !== urlType;
    previousUrlType.current = urlType;

    if (urlChanged) {
      isArrivalPending.current = false;

      // Our own write catching up, or already showing what the URL says.
      if (
        consumeAuthDialogUrlWrite(urlType) ||
        urlType === store.activeAuthDialog
      ) {
        return;
      }

      // The param was removed from outside while a dialog was open.
      if (urlType === null) {
        store.setActiveAuthDialog(null);
        store.setAuthDialogOnSuccess(null);
        clearAuthDialogSession();
        return;
      }

      isArrivalPending.current = true;
    }

    if (!isArrivalPending.current || !isAuthResolved || urlType === null) {
      return;
    }
    isArrivalPending.current = false;

    const session = readAuthDialogSession();
    const hasMatchingSession = session?.type === urlType;
    const fitsSignInState =
      urlType === "logout" ? isUserAuthenticated : !isUserAuthenticated;
    const chatGoesFirst = !AUTH_OVER_SHARED_CHAT_ENABLED && hasSharedChat;

    if (hasMatchingSession && fitsSignInState && !chatGoesFirst) {
      store.setActiveAuthDialog(urlType);
      return;
    }

    clearAuthDialogSession();
    router.replace(
      buildAuthDialogUrl(
        pathname,
        searchParams.toString(),
        null,
        window.location.hash,
      ),
      { scroll: false },
    );
  }, [
    urlType,
    isAuthResolved,
    isUserAuthenticated,
    hasSharedChat,
    pathname,
    searchParams,
    router,
  ]);

  useEffect(() => {
    if (authParam === null || urlType !== null) return;

    router.replace(
      buildAuthDialogUrl(
        pathname,
        searchParams.toString(),
        null,
        window.location.hash,
      ),
      { scroll: false },
    );
  }, [authParam, urlType, pathname, searchParams, router]);
};
