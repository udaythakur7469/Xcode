"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useUserStore } from "@/features/userStore";
import { useAuthDialog } from "@/hooks/useAuthDialog";

/**
 * Used by every "Take interview" / "Start an interview" style button.
 * Auth is checked (or re-checked) right at click time, before we ever
 * navigate — so by the time /practice-interview or /generate-interview
 * mounts, useUserStore already has a resolved isUserAuthenticated value
 * (the store is shared across client-side navigations) and
 * InterviewAuthGate never has to show its loading/blocking state.
 *
 * When the user turns out to be signed out, the login dialog opens with the
 * interview's path as its destination. That path is kept in sessionStorage
 * (see authDialogSession.ts) rather than in this hook's state, so it
 * survives a reload of the dialog; AuthDialogHost takes the user there once
 * they've signed in.
 */
export const useInterviewAuthGuard = () => {
  const router = useRouter();
  const { checkAuth } = useUserStore();
  const { openLogin } = useAuthDialog();

  const goToInterview = useCallback(
    async (path: string) => {
      await checkAuth().catch(() => {});

      if (useUserStore.getState().isUserAuthenticated) {
        router.push(path);
      } else {
        openLogin({ next: path });
      }
    },
    [checkAuth, openLogin, router],
  );

  return { goToInterview };
};
