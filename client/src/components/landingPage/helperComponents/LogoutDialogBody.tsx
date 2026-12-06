import React, { useEffect, useRef, useState } from "react";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PropagateLoader } from "react-spinners";
import { Check } from "lucide-react";
import { useAuthStore } from "@/features/authStore";
import { useUserStore } from "@/features/userStore";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useChatStore } from "@/features/chatStore";
import { releaseBodyLock } from "@/lib/releaseBodyLock";

const SUCCESS_MESSAGE_MS = 3000;
const COUNTDOWN_START_SECONDS = 3;

type LogoutDialogBodyProps = {
  onClose: () => void;
  // Reports isLoading || isSuccess up to LogoutDialog, which uses it to keep
  // the dialog open and non-dismissible through the logout + countdown.
  onBusyChange?: (isBusy: boolean) => void;
};

const LogoutDialogBody: React.FC<LogoutDialogBodyProps> = ({
  onClose,
  onBusyChange,
}) => {
  const router = useRouter();
  const pathname = usePathname();

  const { logout, isLoading, error } = useAuthStore();
  const { resetStore } = useChatStore();
  const setIsLoggingOut = useUserStore((state) => state.setIsLoggingOut);

  const [isSuccess, setIsSuccess] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_START_SECONDS);
  const successTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );

  const isBusy = isLoading || isSuccess;

  useEffect(() => {
    onBusyChange?.(isBusy);
  }, [isBusy, onBusyChange]);

  // Guards against calling onClose/router.replace, or leaving the countdown
  // ticking, if this component happens to unmount before the success-message
  // timeout fires. Also hands the dialog back to "not busy" - this body is
  // remounted on every open, and LogoutDialog outlives it.
  useEffect(() => {
    return () => {
      if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
      if (countdownIntervalRef.current)
        clearInterval(countdownIntervalRef.current);
      onBusyChange?.(false);
    };
  }, [onBusyChange]);

  const finishLogout = () => {
    // Close the dialog, then release any body lock it left behind, then
    // navigate - in that exact order, so nothing gets unmounted
    // mid-transition by the navigation.
    onClose();
    releaseBodyLock();

    if (pathname.startsWith("/account")) {
      // isLoggingOut is deliberately left true here: flipping it back before
      // the route has changed would let AccountAuthGate lock the page and
      // start its own redirect. The gate clears the flag when it unmounts,
      // i.e. once we've actually left /account.
      router.replace("/");
    } else {
      setIsLoggingOut(false);
    }
  };

  const handleLogout = async () => {
    // Tell AccountAuthGate not to treat the signed-out state that logout()
    // is about to cause as "session lost" - this dialog does its own
    // redirect once the success countdown ends.
    setIsLoggingOut(true);

    try {
      // 1️⃣ Logout
      await logout();

      // 2️⃣ Reset chat/global state
      resetStore();

      // 3️⃣ Show "Logout successful · Redirecting in 3…2…1" in the button
      // for a moment before actually closing anything - the dialog stays
      // open and non-dismissible for this window (see LogoutDialog's
      // onInteractOutside/onEscapeKeyDown).
      setIsSuccess(true);
      setSecondsLeft(COUNTDOWN_START_SECONDS);

      countdownIntervalRef.current = setInterval(() => {
        setSecondsLeft((s) => Math.max(s - 1, 1));
      }, 1000);

      successTimeoutRef.current = setTimeout(() => {
        if (countdownIntervalRef.current)
          clearInterval(countdownIntervalRef.current);
        finishLogout();
      }, SUCCESS_MESSAGE_MS);
    } catch (err) {
      setIsLoggingOut(false);
      console.error("Logout failed:", err);
    }
  };

  return (
    <>
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
      >
        <DialogHeader className="flex items-center justify-center">
          <DialogTitle className="text-2xl text-center">
            Are you sure you want to logout?
          </DialogTitle>
        </DialogHeader>

        <Button
          variant="destructive"
          onClick={handleLogout}
          disabled={isBusy}
          className="w-full mt-6 flex justify-center items-center overflow-hidden"
        >
          <AnimatePresence mode="wait" initial={false}>
            {isLoading ? (
              <motion.span
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="flex items-center"
              >
                <PropagateLoader size={8} />
              </motion.span>
            ) : isSuccess ? (
              <motion.span
                key="success"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                className="flex items-center gap-2 text-white"
              >
                <Check className="h-4 w-4 shrink-0" />
                Logout successful · Redirecting in {secondsLeft}...
              </motion.span>
            ) : error ? (
              <motion.span
                key="error"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                {error}
              </motion.span>
            ) : (
              <motion.span
                key="default"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                Logout
              </motion.span>
            )}
          </AnimatePresence>
        </Button>
      </motion.div>
    </>
  );
};

export default LogoutDialogBody;
