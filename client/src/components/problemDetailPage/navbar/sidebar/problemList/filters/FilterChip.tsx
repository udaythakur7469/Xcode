"use client";

// ─────────────────────────────────────────────────────────────
// FilterChip Component
// A toggle chip used by the difficulty and topic filters
// Place this file at: src/components/problemDetailPage/navbar/sidebar/problemList/filters/FilterChip.tsx
// ─────────────────────────────────────────────────────────────

import React from "react";
import { cn } from "@/lib/utils";

interface FilterChipProps {
  label: string;
  isSelected: boolean;
  onClick: () => void;
  // Extra classes while the chip is NOT selected (e.g. a difficulty colour)
  unselectedClassName?: string;
}

const FilterChip: React.FC<FilterChipProps> = ({
  label,
  isSelected,
  onClick,
  unselectedClassName,
}) => (
  <button
    type="button"
    aria-pressed={isSelected}
    onClick={onClick}
    className={cn(
      "rounded-full border px-3 py-1 text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
      isSelected
        ? "border-green-600 bg-green-600 font-semibold text-white"
        : cn("bg-secondary hover:bg-secondary/70", unselectedClassName),
    )}
  >
    {label}
  </button>
);

export default FilterChip;
