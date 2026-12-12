"use client";

// ─────────────────────────────────────────────────────────────
// StatusFilter Component
// All / Solved / Attempted / Unsolved selector. Guests only get "All": the
// other options stay clickable so they lead to the login dialog, and a
// hover card explains why they are locked
// Place this file at: src/components/problemDetailPage/navbar/sidebar/problemList/filters/StatusFilter.tsx
// ─────────────────────────────────────────────────────────────

import React from "react";
import { cn } from "@/lib/utils";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { PROBLEM_STATUS_OPTIONS } from "@/constants/problemList";
import { useProblemListFilters } from "@/hooks/useProblemListFilters";

interface StatusFilterProps {
  // Opens the login dialog (guests clicking a locked option)
  onRequestLogin: () => void;
}

const StatusFilter: React.FC<StatusFilterProps> = ({ onRequestLogin }) => {
  const { isAuthenticated, effectiveStatus, setStatus } =
    useProblemListFilters();

  const options = (
    <div
      role="radiogroup"
      aria-label="Status"
      className="inline-flex max-w-full overflow-hidden rounded-md border"
    >
      {PROBLEM_STATUS_OPTIONS.map((option) => {
        const isLocked = !isAuthenticated && option.value !== "all";
        const isSelected = effectiveStatus === option.value;

        // Locked options are aria-disabled, not `disabled`: clicking one is
        // how a guest gets to the login dialog
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-disabled={isLocked}
            onClick={() =>
              isLocked ? onRequestLogin() : setStatus(option.value)
            }
            className={cn(
              "whitespace-nowrap px-2.5 py-1.5 text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              isSelected
                ? "bg-green-600 font-semibold text-white"
                : "hover:bg-secondary",
              isLocked && "cursor-not-allowed opacity-50 hover:bg-transparent",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );

  if (isAuthenticated) return options;

  return (
    <HoverCard openDelay={250}>
      <HoverCardTrigger asChild>
        <div className="inline-block max-w-full">{options}</div>
      </HoverCardTrigger>
      <HoverCardContent align="start" className="px-2.5 py-1.5 text-xs">
        Log in to filter by status
      </HoverCardContent>
    </HoverCard>
  );
};

export default StatusFilter;
