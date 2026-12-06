"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuthDialogStore } from "@/features/authDialogStore";
import {
  closeAuthDialog,
  openAuthDialog,
  OpenAuthDialogOptions,
} from "@/lib/authDialog/authDialogController";
import { AuthDialogType } from "@/lib/authDialog/authDialogTypes";

/**
 * The one way to open or close a login / signup / forgot-password / logout
 * dialog. The dialogs themselves are rendered once, by AuthDialogHost in the
 * root layout, and driven by the URL (?auth=login, ...) so they survive a
 * reload - components just call openLogin() instead of each owning their own
 * dialog and open/closed state.
 *
 * Deliberately doesn't use useSearchParams, so any component can call this
 * without needing a Suspense boundary around it.
 */
export const useAuthDialog = () => {
  const router = useRouter();
  const activeAuthDialog = useAuthDialogStore((state) => state.activeType);

  const replaceUrl = useCallback(
    (url: string) => router.replace(url, { scroll: false }),
    [router],
  );

  const open = useCallback(
    (type: AuthDialogType, options: OpenAuthDialogOptions = {}) =>
      openAuthDialog(type, options, replaceUrl),
    [replaceUrl],
  );

  const openLogin = useCallback(
    (options?: OpenAuthDialogOptions) => open("login", options),
    [open],
  );

  const openSignup = useCallback(
    (options?: OpenAuthDialogOptions) => open("signup", options),
    [open],
  );

  const openForgotPassword = useCallback(
    (options?: OpenAuthDialogOptions) => open("forgot-password", options),
    [open],
  );

  const openLogout = useCallback(() => open("logout"), [open]);

  const closeAuthDialogs = useCallback(
    () => closeAuthDialog(replaceUrl),
    [replaceUrl],
  );

  return {
    activeAuthDialog,
    // For things that have to leave the page alone while a dialog is up, e.g.
    // ProblemSidebar not treating a click inside the dialog as an outside click.
    isAuthDialogOpen: activeAuthDialog !== null,
    openLogin,
    openSignup,
    openForgotPassword,
    openLogout,
    closeAuthDialog: closeAuthDialogs,
  };
};
