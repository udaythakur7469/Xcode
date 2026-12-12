"use client";

// ─────────────────────────────────────────────────────────────
// DifficultyFilter Component
// Easy / Medium / Hard chips (any combination)
// Place this file at: src/components/problemDetailPage/navbar/sidebar/problemList/filters/DifficultyFilter.tsx
// ─────────────────────────────────────────────────────────────

import React from "react";
import FilterChip from "./FilterChip";
import { PROBLEM_DIFFICULTY_OPTIONS } from "@/constants/problemList";
import { useProblemListFilters } from "@/hooks/useProblemListFilters";

const DifficultyFilter: React.FC = () => {
  const { difficulties, toggleDifficulty } = useProblemListFilters();

  return (
    <div className="flex flex-wrap gap-1.5">
      {PROBLEM_DIFFICULTY_OPTIONS.map((option) => (
        <FilterChip
          key={option.value}
          label={option.label}
          isSelected={difficulties.includes(option.value)}
          unselectedClassName={option.textClass}
          onClick={() => toggleDifficulty(option.value)}
        />
      ))}
    </div>
  );
};

export default DifficultyFilter;
