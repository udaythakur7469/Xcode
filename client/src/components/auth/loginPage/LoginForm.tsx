"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  loginSchema,
  LoginFormData,
} from "@/components/auth/schemas/loginSchema";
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
import { EyeOff, Eye, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { OAuthButtons } from "@/components/auth/helperComponents/OAuthButtons";
import { MagicLinkButton } from "@/components/auth/helperComponents/MagicLinkButton";
import {
  useAuthDraftDefaults,
  useAuthDraftFormSync,
} from "@/hooks/useAuthDraft";

const SUCCESS_MESSAGE_MS = 3000;
const COUNTDOWN_START_SECONDS = 3;

// The only field of this form that's kept across a reload. The password is
// never saved anywhere.
const LOGIN_DRAFT_FIELDS = ["email"] as const;

interface LoginFormProps {
  onSuccess?: () => void;
  onSuccessfulAuth: () => void;
  openSignup: () => void;
  openForgotPassword: () => void;
  // Reports isLoading || isSuccess up to LoginDialog, which forwards it to
  // CustomDialog as preventClose - keeps the dialog open and non-dismissible
  // through the whole loader -> success-message window.
  onBusyChange?: (isBusy: boolean) => void;
}

export const LoginForm = ({
  onSuccess,
  onSuccessfulAuth,
  openSignup,
  openForgotPassword,
  onBusyChange,
}: LoginFormProps) => {
  const draft = useAuthDraftDefaults("login");

  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: draft.email ?? "", password: "" },
  });

  useAuthDraftFormSync(form, "login", LOGIN_DRAFT_FIELDS);

  const { login, isLoading, error } = useAuthStore();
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

  // Guards against calling onSuccessfulAuth/onSuccess, or leaving the
  // countdown ticking, if this component happens to unmount before the
  // success-message timeout fires.
  useEffect(() => {
    return () => {
      if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
      if (countdownIntervalRef.current)
        clearInterval(countdownIntervalRef.current);
    };
  }, []);

  const onSubmit = async (loginData: LoginFormData) => {
    try {
      await login(loginData.email, loginData.password);

      // Show "Login successful · Redirecting in 3…2…1" in the button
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
      }, SUCCESS_MESSAGE_MS);
    } catch (err) {
      console.log(err);
    }
  };

  const isBusy = isLoading || isSuccess;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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
                  />
                  <Button
                    title={showPassword ? "Hide password" : "Show password"}
                    type="button"
                    variant="password"
                    size="icon"
                    onMouseDown={(e) => {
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

        {/* Divider */}
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground">or</span>
          </div>
        </div>

        {/* OAuth buttons */}
        <OAuthButtons mode="login" />

        {/* Divider */}
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground">or</span>
          </div>
        </div>

        {/* Magic Link */}
        <MagicLinkButton draftScope="login" />

        {/* Login button */}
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
                Login successful · Redirecting in {secondsLeft}...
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
                Login
              </motion.span>
            )}
          </AnimatePresence>
        </Button>

        {/* Switch to signup */}
        <p className="text-sm text-center text-muted-foreground">
          Don&apos;t have an account?{" "}
          <button
            type="button"
            onClick={openSignup}
            className="text-blue-500 hover:underline"
          >
            Sign Up
          </button>
        </p>

        {/* Forgot password */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={openForgotPassword}
            className="text-sm text-muted-foreground hover:underline"
          >
            Forgot password?
          </button>
        </div>
      </form>
    </Form>
  );
};
