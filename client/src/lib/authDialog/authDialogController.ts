import { useAuthStore } from "@/features/authStore";
import { AUTH_DIALOG_PARAM, AuthDialogType } from "./authDialogTypes";
import { buildAuthDialogUrl } from "./authDialogUrl";
import { isSafeInternalPath } from "./authDialogPath";
import { recordAuthDialogUrlWrite } from "./authDialogUrlWrites";
import {
  clearAuthDialogSession,
  startAuthDialogSession,
  switchAuthDialogSession,
} from "./authDialogSession";

export type OpenAuthDialogOptions = {
  // Extra work to run after a successful login/signup, instead of the
  // default checkAuth() (pass one that calls checkAuth itself if needed).
  onSuccess?: () => void | Promise<void>;
  // Where to go once the user is signed in. Must be an internal path.
  next?: string;
};

// How the URL actually gets updated is up to the caller (router.replace in
// the app) - keeping that out of here is what makes this testable.
export type ReplaceAuthDialogUrl = (url: string) => void;

// Sets ?auth= (or removes it) on the CURRENT address, keeping every other
// param. Reads window.location at call time instead of useSearchParams so
// that components calling openLogin() don't each need a Suspense boundary
// just to open a dialog.
const writeAuthDialogUrl = (
  type: AuthDialogType | null,
  replaceUrl: ReplaceAuthDialogUrl,
) => {
  const { pathname, search, hash } = window.location;
  const current = new URLSearchParams(search).get(AUTH_DIALOG_PARAM);

  if (current === type) return;

  recordAuthDialogUrlWrite(type);
  replaceUrl(buildAuthDialogUrl(pathname, search, type, hash));
};

export const openAuthDialog = (
  type: AuthDialogType,
  options: OpenAuthDialogOptions,
  replaceUrl: ReplaceAuthDialogUrl,
) => {
  const store = useAuthStore.getState();
  const isSwitchingDialogs = store.activeAuthDialog !== null;
  const next = isSafeInternalPath(options.next) ? options.next : null;

  if (isSwitchingDialogs) {
    switchAuthDialogSession(type);
  } else {
    startAuthDialogSession(type, next);
  }

  store.setAuthDialogOnSuccess(
    options.onSuccess ??
      (isSwitchingDialogs ? store.authDialogOnSuccess : null),
  );
  store.setActiveAuthDialog(type);
  writeAuthDialogUrl(type, replaceUrl);
};

// Used for every way a dialog ends - clicking outside, Esc, a finished
// success countdown - because they all mean the same thing: forget the
// dialog, what was typed into it, and where it was going.
export const closeAuthDialog = (replaceUrl: ReplaceAuthDialogUrl) => {
  const store = useAuthStore.getState();

  store.setActiveAuthDialog(null);
  store.setAuthDialogOnSuccess(null);
  clearAuthDialogSession();
  writeAuthDialogUrl(null, replaceUrl);
};
