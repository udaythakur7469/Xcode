"use client";

import { useShallow } from "zustand/react/shallow";
import { useProblemStore } from "@/features/problemStore";
import { useUserStore } from "@/features/userStore";
import type { ProblemStatusFilter } from "@/types/problemList";

/**
 * The Problem List sidebar's filters plus what the UI derives from them.
 * Reads only the sidebar's own slice of the shared problem store, so
 * unrelated changes (problem details, hints...) never re-render its users.
 */
export function useProblemListFilters() {
  const isAuthenticated = useUserStore((s) => s.isUserAuthenticated);

  const filters = useProblemStore(
    useShallow((s) => ({
      query: s.navQuery,
      status: s.navStatus,
      difficulties: s.navDifficulties,
      tags: s.navTags,
      setQuery: s.setNavQuery,
      setStatus: s.setNavStatus,
      toggleDifficulty: s.toggleNavDifficulty,
      toggleTag: s.toggleNavTag,
      resetFilters: s.resetNavFilters,
    })),
  );

  // Guests can't use the Status filter, so it never counts as active for them
  const effectiveStatus: ProblemStatusFilter = isAuthenticated
    ? filters.status
    : "all";

  const activeFilterCount =
    (effectiveStatus !== "all" ? 1 : 0) +
    filters.difficulties.length +
    filters.tags.length;

  const canReset = activeFilterCount > 0 || filters.query !== "";

  return {
    ...filters,
    isAuthenticated,
    effectiveStatus,
    activeFilterCount,
    canReset,
  };
}
