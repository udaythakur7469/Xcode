"use client";

// ─────────────────────────────────────────────────────────────
// ProblemListRowSkeleton Component
// Placeholder for a ProblemListRow while the list is loading. Built from
// the same grid, height and columns as the real row (only the contents
// are placeholders), so nothing moves when real rows replace it
// Place this file at: src/components/problemDetailPage/navbar/sidebar/problemList/ProblemListRowSkeleton.tsx
// ─────────────────────────────────────────────────────────────

import React from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PROBLEM_ROW_BASE_CLASS,
  PROBLEM_ROW_GRID_CLASS,
  PROBLEM_ROW_SKELETON_TITLE_WIDTHS,
} from "@/constants/problemList";
import type { ProblemListLayout } from "@/types/problemList";

interface ProblemListRowSkeletonProps {
  layout: ProblemListLayout;
  // Position in the list: gives each row a different title width
  index: number;
  // false for guests: the real rows have no status icon either
  showStatus: boolean;
}

const ProblemListRowSkeleton: React.FC<ProblemListRowSkeletonProps> = ({
  layout,
  index,
  showStatus,
}) => {
  const titleWidth =
    PROBLEM_ROW_SKELETON_TITLE_WIDTHS[
      index % PROBLEM_ROW_SKELETON_TITLE_WIDTHS.length
    ];

  return (
    <div
      aria-hidden="true"
      className={cn(PROBLEM_ROW_BASE_CLASS, PROBLEM_ROW_GRID_CLASS[layout])}
    >
      <span className="flex items-center">
        {showStatus && <Skeleton className="h-4 w-4 rounded-full" />}
      </span>

      <span>
        <Skeleton className="h-3 w-[22px]" />
      </span>

      <span>
        <Skeleton className="h-3.5" style={{ width: `${titleWidth}%` }} />
      </span>

      {layout === "wide" && (
        <span>
          <Skeleton className="h-3 w-[60%]" />
        </span>
      )}

      <span>
        {layout === "compact" ? (
          <Skeleton className="h-[9px] w-[9px] rounded-full" />
        ) : (
          <Skeleton className="h-3 w-11" />
        )}
      </span>
    </div>
  );
};

export default ProblemListRowSkeleton;
