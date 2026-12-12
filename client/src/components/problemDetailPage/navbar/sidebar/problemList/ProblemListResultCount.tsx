"use client";

// ─────────────────────────────────────────────────────────────
// ProblemListResultCount Component
// The "Showing 20 of 150 problems" line above the list. Announced to
// screen readers whenever it changes
// Place this file at: src/components/problemDetailPage/navbar/sidebar/problemList/ProblemListResultCount.tsx
// ─────────────────────────────────────────────────────────────

import React from "react";

interface ProblemListResultCountProps {
  loadedCount: number;
  // Problems matching the current filters. null until the first response
  total: number | null;
  isLoading: boolean;
  // false until the list has loaded at least once
  hasLoaded: boolean;
  // true when the first page failed to load
  hasFailed: boolean;
}

const ProblemListResultCount: React.FC<ProblemListResultCountProps> = ({
  loadedCount,
  total,
  isLoading,
  hasLoaded,
  hasFailed,
}) => {
  const text = hasFailed
    ? "Couldn't load problems"
    : isLoading
      ? hasLoaded
        ? "Searching…"
        : "Loading…"
      : total === null
        ? ""
        : total === 0
          ? "No problems found"
          : `Showing ${loadedCount} of ${total} problems`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-7 flex-none items-center border-b px-3.5 text-xs text-muted-foreground"
    >
      {text}
    </div>
  );
};

export default ProblemListResultCount;
