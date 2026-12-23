"use client";

// ─────────────────────────────────────────────────────────────
// ProblemListToolbar Component
// The search box and filters button under the sidebar's header, plus the
// filters popover that opens beneath them
// Place this file at: src/components/problemDetailPage/navbar/sidebar/problemList/ProblemListToolbar.tsx
// ─────────────────────────────────────────────────────────────

import React, { useRef, type RefObject } from "react";
import ProblemSearchInput from "./ProblemSearchInput";
import ProblemFiltersButton from "./ProblemFiltersButton";
import ProblemFiltersPopover from "./ProblemFiltersPopover";
import type { ProblemListLayout } from "@/types/problemList";

interface ProblemListToolbarProps {
  layout: ProblemListLayout;
  isFiltersOpen: boolean;
  onFiltersOpenChange: (isOpen: boolean) => void;
  searchInputRef: RefObject<HTMLInputElement>;
  // Opens the login dialog (guests clicking the locked Status filter)
  onRequestLogin: () => void;
  isAuthDialogOpen: boolean;
}

const ProblemListToolbar: React.FC<ProblemListToolbarProps> = ({
  layout,
  isFiltersOpen,
  onFiltersOpenChange,
  searchInputRef,
  onRequestLogin,
  isAuthDialogOpen,
}) => {
  const filtersButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="relative flex-none border-b p-3">
      <div className="flex items-center gap-2">
        <ProblemSearchInput inputRef={searchInputRef} />
        <ProblemFiltersButton
          layout={layout}
          isOpen={isFiltersOpen}
          onClick={() => onFiltersOpenChange(!isFiltersOpen)}
          buttonRef={filtersButtonRef}
        />
      </div>

      <ProblemFiltersPopover
        isOpen={isFiltersOpen}
        onClose={() => onFiltersOpenChange(false)}
        triggerRef={filtersButtonRef}
        onRequestLogin={onRequestLogin}
        isAuthDialogOpen={isAuthDialogOpen}
      />
    </div>
  );
};

export default ProblemListToolbar;
