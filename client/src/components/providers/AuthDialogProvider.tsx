"use client";

import React, { Suspense } from "react";
import AuthDialogHost from "@/components/auth/authDialogHost/AuthDialogHost";

// Mounted once in the root layout, next to the other app-wide pieces
// (AuthProvider, Toaster, ClientFABWrapper). It lives here rather than inside
// ClientFABWrapper because that skips the interview call routes, which have
// auth dialogs of their own to show.
//
// The Suspense boundary is needed because the host reads the URL with
// useSearchParams - same reason ClientFABWrapper wraps FloatingActionButtons.
const AuthDialogProvider: React.FC = () => {
  return (
    <Suspense fallback={null}>
      <AuthDialogHost />
    </Suspense>
  );
};

export default AuthDialogProvider;
