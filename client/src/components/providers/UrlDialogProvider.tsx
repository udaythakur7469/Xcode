"use client";

import React, { Suspense } from "react";
import UrlDialogSync from "@/components/urlDialog/UrlDialogSync";

// Mounted once in the root layout, next to AuthDialogProvider. It lives there
// rather than inside ClientFABWrapper because the share post dialog is on the
// problem pages and has to be brought back whether or not the floating
// buttons are rendered.
//
// The Suspense boundary is needed because the sync hook reads the URL with
// useSearchParams - same reason AuthDialogProvider wraps AuthDialogHost.
const UrlDialogProvider: React.FC = () => {
  return (
    <Suspense fallback={null}>
      <UrlDialogSync />
    </Suspense>
  );
};

export default UrlDialogProvider;
