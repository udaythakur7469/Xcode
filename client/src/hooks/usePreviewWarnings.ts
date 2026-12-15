"use client";

import { useEffect, useState } from "react";
import { ShareWarning, SmartSharePlatform } from "@/types/share";

export type PreviewWarningEntry = {
  warning: ShareWarning;
  // Position in the original warnings array. Used as the stable key and as the
  // identity for dismissing, so a dismissal never shifts another row.
  index: number;
};

// State of the warnings inside SharePreviewModal: whether they are shown, which
// ones the user dismissed, and the numbers the toggle button needs.
//
// Warnings start hidden. Both the shown state and the dismissals reset whenever
// the platform or the warning set changes, so nothing leaks across a different
// smart-share selection.
export const usePreviewWarnings = (
  platform: SmartSharePlatform,
  warnings: ShareWarning[],
) => {
  const [showWarnings, setShowWarnings] = useState(false);
  const [dismissedWarnings, setDismissedWarnings] = useState<Set<number>>(
    new Set(),
  );

  useEffect(() => {
    setShowWarnings(false);
    setDismissedWarnings(new Set());
  }, [platform, warnings]);

  const remainingWarnings: PreviewWarningEntry[] = warnings
    .map((warning, index) => ({ warning, index }))
    .filter(({ index }) => !dismissedWarnings.has(index));

  const hasWarnSeverity = remainingWarnings.some(
    ({ warning }) => warning.severity === "warn",
  );

  const toggleWarnings = () => setShowWarnings((prev) => !prev);

  const dismissWarning = (index: number) => {
    setDismissedWarnings((prev) => new Set(prev).add(index));
  };

  return {
    remainingWarnings,
    warningCount: remainingWarnings.length,
    hasWarnSeverity,
    showWarnings,
    toggleWarnings,
    dismissWarning,
  };
};
