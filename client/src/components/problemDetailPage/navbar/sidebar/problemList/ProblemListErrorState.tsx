"use client";

// ─────────────────────────────────────────────────────────────
// ProblemListErrorState Component
// "Couldn't load problems" message with a Retry button. Used both when the
// first page fails (centred, roomy) and when "load more" fails (below the
// rows that did load)
// Place this file at: src/components/problemDetailPage/navbar/sidebar/problemList/ProblemListErrorState.tsx
// ─────────────────────────────────────────────────────────────

import React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface ProblemListErrorStateProps {
  message: string;
  onRetry: () => void;
  // Less vertical padding when it sits below already loaded rows
  isCompact?: boolean;
}

const ProblemListErrorState: React.FC<ProblemListErrorStateProps> = ({
  message,
  onRetry,
  isCompact = false,
}) => (
  <div
    className={cn(
      "flex flex-col items-center gap-3 px-6 text-center text-sm text-muted-foreground",
      isCompact ? "py-6" : "py-10",
    )}
  >
    <p>{message}</p>
    <Button variant="secondary" size="sm" onClick={onRetry}>
      Retry
    </Button>
  </div>
);

export default ProblemListErrorState;
