"use client";

// ─────────────────────────────────────────────────────────────
// ProblemFiltersButton Component
// The "Filters" button next to the search box, with a badge showing how
// many filters are active. Drops its label when the sidebar is narrow
// Place this file at: src/components/problemDetailPage/navbar/sidebar/problemList/ProblemFiltersButton.tsx
// ─────────────────────────────────────────────────────────────

import React, { type RefObject } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProblemListFilters } from "@/hooks/useProblemListFilters";
import type { ProblemListLayout } from "@/types/problemList";

interface ProblemFiltersButtonProps {
  layout: ProblemListLayout;
  isOpen: boolean;
  onClick: () => void;
  buttonRef: RefObject<HTMLButtonElement>;
}

const ProblemFiltersButton: React.FC<ProblemFiltersButtonProps> = ({
  layout,
  isOpen,
  onClick,
  buttonRef,
}) => {
  const { activeFilterCount } = useProblemListFilters();

  return (
    <Button
      ref={buttonRef}
      type="button"
      variant="secondary"
      aria-label="Filters"
      aria-haspopup="true"
      aria-expanded={isOpen}
      aria-controls="problem-list-filters"
      onClick={onClick}
      className="flex-none px-3"
    >
      <SlidersHorizontal />
      {layout !== "compact" && <span>Filters</span>}
      {activeFilterCount > 0 && (
        <span className="rounded-full bg-green-600 px-1.5 text-[11px] font-bold leading-4 text-white">
          {activeFilterCount}
        </span>
      )}
    </Button>
  );
};

export default ProblemFiltersButton;
