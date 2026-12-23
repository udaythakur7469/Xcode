"use client";

// ─────────────────────────────────────────────────────────────
// ProblemListRow Component
// One problem in the Problem List: status icon, id, title and difficulty
// (plus its first topics on a wide sidebar, or a difficulty dot on a
// narrow one). Shares its grid and height with ProblemListRowSkeleton
// Place this file at: src/components/problemDetailPage/navbar/sidebar/problemList/ProblemListRow.tsx
// ─────────────────────────────────────────────────────────────

import React from "react";
import { cn } from "@/lib/utils";
import {
  PROBLEM_DIFFICULTY_OPTIONS,
  PROBLEM_ROW_BASE_CLASS,
  PROBLEM_ROW_GRID_CLASS,
  PROBLEM_STATUS_LABELS,
} from "@/constants/problemList";
import type { ProblemListItem, ProblemListLayout } from "@/types/problemList";
import ProblemStatusIcon from "./ProblemStatusIcon";

interface ProblemListRowProps {
  item: ProblemListItem;
  layout: ProblemListLayout;
  isCurrent: boolean;
  // false for guests: the status column stays empty
  showStatus: boolean;
  shouldRevealStatus: boolean;
  // Roving tabindex: exactly one row in the list is a tab stop
  tabIndex: 0 | -1;
  onSelect: (item: ProblemListItem) => void;
  onFocus: (item: ProblemListItem) => void;
}

const ProblemListRow: React.FC<ProblemListRowProps> = ({
  item,
  layout,
  isCurrent,
  showStatus,
  shouldRevealStatus,
  tabIndex,
  onSelect,
  onFocus,
}) => {
  const status = showStatus ? item.status : null;
  const statusLabel = status ? PROBLEM_STATUS_LABELS[status] : null;
  const difficulty = PROBLEM_DIFFICULTY_OPTIONS.find(
    (option) => option.value === item.difficulty,
  );

  return (
    <div
      role="option"
      aria-selected={isCurrent}
      aria-current={isCurrent ? "true" : undefined}
      aria-label={`${item.id}. ${item.title}, ${item.difficulty}${
        statusLabel ? `, ${statusLabel}` : ""
      }`}
      tabIndex={tabIndex}
      data-problem-row=""
      data-problem-id={item.id}
      data-current-problem={isCurrent ? "true" : undefined}
      onClick={() => onSelect(item)}
      onFocus={() => onFocus(item)}
      className={cn(
        PROBLEM_ROW_BASE_CLASS,
        PROBLEM_ROW_GRID_CLASS[layout],
        "relative cursor-pointer outline-none transition-colors hover:bg-secondary focus-visible:bg-secondary focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        isCurrent &&
          "bg-brand-muted hover:bg-brand-muted before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-brand",
      )}
    >
      <span className="flex items-center" title={statusLabel ?? undefined}>
        <ProblemStatusIcon status={status} shouldReveal={shouldRevealStatus} />
      </span>

      <span className="text-sm tabular-nums text-muted-foreground">
        {item.id}
      </span>

      <span className="truncate text-sm">{item.title}</span>

      {layout === "wide" && (
        <span className="truncate text-xs text-muted-foreground">
          {item.tags.slice(0, 2).join(", ")}
        </span>
      )}

      <span>
        {layout === "compact" ? (
          <span
            className={cn(
              "block h-[9px] w-[9px] rounded-full",
              difficulty?.dotClass,
            )}
            title={item.difficulty}
            aria-hidden="true"
          />
        ) : (
          <span className={cn("text-sm capitalize", difficulty?.textClass)}>
            {item.difficulty}
          </span>
        )}
      </span>
    </div>
  );
};

// Rows re-render only when their own props change, not on every list update
export default React.memo(ProblemListRow);