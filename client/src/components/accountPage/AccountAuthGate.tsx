"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { useUserStore } from "@/features/userStore";

type AccountAuthGateProps = { children: React.ReactNode };

const REDIRECT_SECONDS = 3;

/**
 * Blocks /account/[name] for signed-out users: page content sits blurred
 * and non-interactive behind a fixed, non-dismissible dialog telling them
 * to log in or sign up. No login form here — after REDIRECT_SECONDS the
 * user is sent back to the previous page.
 *
 * This is the single owner of "signed-out user on /account gets sent away"
 * (Navbar used to redirect to "/" on its own, before this card could be
 * read). It covers both cases:
 *  - opening /account while signed out, and
 *  - a session that stops being valid while the page is open (e.g. it
 *    expired, or the user logged out in another tab) - the latch below is
 *    released so the page locks and the same countdown plays.
 * A logout started from LogoutDialog is the exception: it plays its own
 * "Logout successful · Redirecting in 3..." countdown and does its own
 * redirect, so this gate ignores the signed-out state while isLoggingOut.
 *
 * Doesn't call checkAuth() itself — AuthProvider (mounted once in the root
 * layout) owns that. This just reads the resulting state, and additionally
 * waits for isHydrated so a reload never flashes the "login required"
 * dialog for a second while the persisted session is still loading.
 */
const AccountAuthGate: React.FC<AccountAuthGateProps> = ({ children }) => {
  const router = useRouter();
  const {
    isUserAuthenticated,
    isCheckingUserAuth,
    isHydrated,
    isLoggingOut,
    setIsLoggingOut,
  } = useUserStore();

  const [hasBeenAuthenticated, setHasBeenAuthenticated] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(REDIRECT_SECONDS);

  const isStillResolving = !isHydrated || isCheckingUserAuth;

  // Latch: once signed in (including the optimistic persisted state), the
  // page stays unlocked so background revalidations never flash the lock.
  // It's released only when a finished check says the session is gone - and
  // never during LogoutDialog's own logout, which handles its redirect itself.
  useEffect(() => {
    if (isUserAuthenticated) {
      setHasBeenAuthenticated(true);
    } else if (!isStillResolving && !isLoggingOut) {
      setHasBeenAuthenticated(false);
    }
  }, [isUserAuthenticated, isStillResolving, isLoggingOut]);

  // LogoutDialog leaves isLoggingOut true while it redirects off /account, so
  // clear it once this page has actually unmounted. Also clear it on mount so
  // a flag left over from a logout that was interrupted (e.g. browser Back
  // during the countdown) can't affect a later visit.
  useEffect(() => {
    setIsLoggingOut(false);
    return () => setIsLoggingOut(false);
  }, [setIsLoggingOut]);

  const isLocked = hasBeenAuthenticated
    ? false
    : isStillResolving || !isUserAuthenticated;

  // Countdown + redirect, only once we're sure the user isn't authenticated
  // (i.e. hydration + the check have both finished and failed).
  useEffect(() => {
    if (!isLocked || isStillResolving) return;

    setSecondsLeft(REDIRECT_SECONDS);
    const interval = setInterval(() => {
      setSecondsLeft((s) => Math.max(s - 1, 1));
    }, 1000);
    const timeout = setTimeout(() => {
      // Go back to where they came from. If this tab has no earlier entry
      // (e.g. /account was opened directly), back() would do nothing, so
      // fall back to the homepage.
      if (window.history.length > 1) {
        router.back();
      } else {
        router.replace("/");
      }
    }, REDIRECT_SECONDS * 1000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [isLocked, isStillResolving, router]);

  return (
    <div className="relative">
      <div
        className={
          isLocked
            ? "pointer-events-none select-none blur-[6px] opacity-60 transition-all"
            : "transition-all"
        }
        aria-hidden={isLocked}
      >
        {children}
      </div>

      {/* Only show the dialog once hydration + the auth check have finished
          and the user is confirmed signed out — never while resolving. */}
      {isLocked && !isStillResolving && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm">
          <div
            className="w-[min(420px,90vw)] rounded-2xl border p-7 text-center shadow-2xl"
            style={{ background: "var(--card)", borderColor: "var(--border)" }}
            role="alertdialog"
            aria-modal="true"
          >
            <div
              className="mx-auto mb-4 flex items-center justify-center rounded-2xl border"
              style={{
                background: "var(--brand-muted)",
                borderColor: "var(--brand-glow)",
                color: "var(--brand)",
                width: 52,
                height: 52,
              }}
            >
              <ShieldAlert className="size-6" />
            </div>
            <h3 className="mb-1.5 text-lg font-semibold">Login required</h3>
            <p className="mb-1.5 text-sm text-muted-foreground">
              Please login or signup to access your account.
            </p>
            <p className="text-xs text-muted-foreground/70">
              Redirecting in {secondsLeft}...
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountAuthGate;
