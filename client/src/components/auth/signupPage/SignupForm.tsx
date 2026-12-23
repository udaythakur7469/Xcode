"use client";

import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  signupSchema,
  SignupFormData,
} from "@/components/auth/schemas/signupSchema";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useAuthStore } from "@/features/authStore";
import { PropagateLoader } from "react-spinners";
import { useRouter } from "next/navigation";
import PasswordStrengthMeter from "../passwordStrength/PasswordStrengthMeter";
import { Eye, EyeOff, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { OAuthButtons } from "@/components/auth/helperComponents/OAuthButtons";
import { MagicLinkButton } from "@/components/auth/helperComponents/MagicLinkButton";
import {
  useAuthDraftDefaults,
  useAuthDraftFormSync,
} from "@/hooks/useAuthDraft";

// Spring config — same as the prototype
const SWAP_SPRING = { type: "spring", stiffness: 300, damping: 28 } as const;

const SUCCESS_MESSAGE_MS = 3000;
const COUNTDOWN_START_SECONDS = 3;

// The fields of this form that are kept across a reload. The password is
// never saved anywhere.
const SIGNUP_DRAFT_FIELDS = ["name", "email"] as const;

interface SignupFormProps {
  onSuccess?: () => void;
  onSuccessfulAuth: () => void;
  openLogin: () => void;
  // Reports isLoading || isSuccess up to SignupDialog, which forwards it to
  // CustomDialog as preventClose - keeps the dialog open and non-dismissible
  // through the whole loader -> success-message window.
  onBusyChange?: (isBusy: boolean) => void;
}

export const SignupForm = ({
  onSuccess,
  onSuccessfulAuth,
  openLogin,
  onBusyChange,
}: SignupFormProps) => {
  const draft = useAuthDraftDefaults("signup");

  const form = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: draft.name ?? "",
      email: draft.email ?? "",
      password: "",
    },
  });

  useAuthDraftFormSync(form, "signup", SIGNUP_DRAFT_FIELDS);

  const passwordValue = form.watch("password");
  const { signUp, isLoading, error } = useAuthStore();
  const router = useRouter();

  // ── Swap zone ────────────────────────────────────────────────────────────────
  const [pwFocused, setPwFocused] = useState(false);
  const [zoneHeight, setZoneHeight] = useState<number>(120);
  const oauthPanelRef = useRef<HTMLDivElement>(null);
  const strengthPanelRef = useRef<HTMLDivElement>(null);

  // Measure both panels on mount and lock to the taller one so the
  // dialog never jumps in height during the slide animation
  useEffect(() => {
    const oh = oauthPanelRef.current?.offsetHeight ?? 0;
    const sh = strengthPanelRef.current?.offsetHeight ?? 0;
    setZoneHeight(Math.max(oh, sh, 120));
  }, []);

  const [showPassword, setShowPassword] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_START_SECONDS);
  const successTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );

  useEffect(() => {
    onBusyChange?.(isLoading || isSuccess);
  }, [isLoading, isSuccess, onBusyChange]);

  // Guards against calling onSuccessfulAuth/onSuccess/router.refresh, or
  // leaving the countdown ticking, if this component happens to unmount
  // before the success timeout fires.
  useEffect(() => {
    return () => {
      if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
      if (countdownIntervalRef.current)
        clearInterval(countdownIntervalRef.current);
    };
  }, []);

  const onSubmit = async (signUpData: SignupFormData) => {
    try {
      await signUp(signUpData.name, signUpData.email, signUpData.password);

      // Show "Signup successful · Redirecting in 3…2…1" in the button
      // before actually closing anything - onBusyChange(true) above keeps
      // the dialog non-dismissible for this window.
      setIsSuccess(true);
      setSecondsLeft(COUNTDOWN_START_SECONDS);

      countdownIntervalRef.current = setInterval(() => {
        setSecondsLeft((s) => Math.max(s - 1, 1));
      }, 1000);

      successTimeoutRef.current = setTimeout(() => {
        if (countdownIntervalRef.current)
          clearInterval(countdownIntervalRef.current);
        onSuccessfulAuth?.();
        onSuccess?.();
        router.refresh();
      }, SUCCESS_MESSAGE_MS);
    } catch (err) {
      console.log(err);
    }
  };

  const isBusy = isLoading || isSuccess;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {/* Name */}
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input type="text" placeholder="Enter your Name" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Email */}
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input type="email" placeholder="Enter your email" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Password */}
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Password</FormLabel>
              <FormControl>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    {...field}
                    className="pr-10"
                    onFocus={() => setPwFocused(true)}
                    onBlur={() => setPwFocused(false)}
                  />
                  <Button
                    title={showPassword ? "Hide password" : "Show password"}
                    type="button"
                    variant="password"
                    size="icon"
                    onMouseDown={(e) => {
                      // Prevents blur firing before click — keeps animation stable
                      e.preventDefault();
                      setShowPassword((prev) => !prev);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div
          className="overflow-hidden"
          style={{ height: zoneHeight }}
          aria-live="polite"
        >
          <motion.div
            className="flex w-[200%]"
            animate={{ x: pwFocused ? "-50%" : "0%" }}
            transition={SWAP_SPRING}
          >
            {/* Panel A — OAuth + Magic Link (default visible) */}
            <div ref={oauthPanelRef} className="w-1/2 pr-2 space-y-2">
              <OAuthButtons mode="signup" />
              <div className="relative my-1">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">
                    or
                  </span>
                </div>
              </div>
              <MagicLinkButton draftScope="signup" />
            </div>

            {/* Panel B — Password strength meter (visible on password focus) */}
            <div ref={strengthPanelRef} className="w-1/2 pl-2">
              <PasswordStrengthMeter password={passwordValue} />
            </div>
          </motion.div>
        </div>

        {/* Sign Up button */}
        <Button
          type="submit"
          disabled={isBusy}
          className={cn(
            "w-full flex items-center justify-center overflow-hidden",
            isSuccess &&
              "bg-green-700 text-white hover:bg-green-700 disabled:opacity-100",
          )}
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
                <PropagateLoader
                  style={{
                    display: "flex",
                    alignItems: "center",
                    height: "100%",
                  }}
                />
              </motion.span>
            ) : isSuccess ? (
              <motion.span
                key="success"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                className="flex items-center gap-2"
              >
                <Check className="h-4 w-4 shrink-0" />
                Signup successful · Redirecting in {secondsLeft}...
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
                Sign Up
              </motion.span>
            )}
          </AnimatePresence>
        </Button>

        {/* Switch to login */}
        <p className="text-sm text-center text-muted-foreground">
          Already have an account?{" "}
          <button
            type="button"
            onClick={openLogin}
            className="text-blue-500 hover:underline"
          >
            Log In
          </button>
        </p>
      </form>
    </Form>
  );
};
