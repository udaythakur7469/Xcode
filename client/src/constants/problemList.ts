// ─────────────────────────────────────────────────────────────
// Problem List Constants
// Paging, persistence, filter options and row layout used by the
// problem-detail page's Problem List sidebar
// Place this file at: src/constants/problemList.ts
// ─────────────────────────────────────────────────────────────

import type {
  ProblemDifficulty,
  ProblemListFilters,
  ProblemListLayout,
  ProblemListStatus,
  ProblemStatusFilter,
} from "@/types/problemList";

// ── Paging ───────────────────────────────────────────────────

export const PROBLEM_LIST_PAGE_SIZE = 20;

// Matches NAVIGATION_MAX_LIMIT on the server. A silent refresh asks for
// "everything that is already loaded" in one request, capped at this
export const PROBLEM_LIST_MAX_REFRESH_LIMIT = 200;

// Skeleton rows shown at the bottom while the next page is loading
export const PROBLEM_LIST_LOAD_MORE_SKELETON_ROWS = 4;

// ── Search and persistence ───────────────────────────────────

export const PROBLEM_LIST_SEARCH_DEBOUNCE_MS = 300;

// sessionStorage: survives problem switches and reloads, not a closed tab
export const PROBLEM_LIST_FILTERS_STORAGE_KEY = "xcode-problem-list-filters";

export const DEFAULT_PROBLEM_LIST_FILTERS: ProblemListFilters = {
  query: "",
  status: "all",
  difficulties: [],
  tags: [],
};

// How long the solved / attempted icons "pop in" after logging in
export const PROBLEM_STATUS_REVEAL_MS = 1500;

// ── Filter options ───────────────────────────────────────────

export const PROBLEM_DIFFICULTY_OPTIONS: {
  value: ProblemDifficulty;
  label: string;
  textClass: string;
  dotClass: string;
}[] = [
  {
    value: "easy",
    label: "Easy",
    textClass: "text-green-500",
    dotClass: "bg-green-500",
  },
  {
    value: "medium",
    label: "Medium",
    textClass: "text-yellow-500",
    dotClass: "bg-yellow-500",
  },
  {
    value: "hard",
    label: "Hard",
    textClass: "text-red-500",
    dotClass: "bg-red-500",
  },
];

export const PROBLEM_STATUS_OPTIONS: {
  value: ProblemStatusFilter;
  label: string;
}[] = [
  { value: "all", label: "All" },
  { value: "solved", label: "Solved" },
  { value: "attempted", label: "Attempted" },
  { value: "unsolved", label: "Unsolved" },
];

export const PROBLEM_STATUS_LABELS: Record<ProblemListStatus, string> = {
  solved: "Solved",
  attempted: "Attempted",
  unsolved: "Unsolved",
};

// ── Rows ─────────────────────────────────────────────────────

// Rows switch layout at these sidebar widths (px)
export const PROBLEM_LIST_COMPACT_MAX_WIDTH = 420;
export const PROBLEM_LIST_WIDE_MIN_WIDTH = 640;

// How many rows PageUp / PageDown jump
export const PROBLEM_LIST_PAGE_JUMP = 8;

// Fixed height (including the bottom border) - never derived from content.
// Real rows and skeleton rows share it so swapping them shifts nothing
export const PROBLEM_ROW_BASE_CLASS =
  "grid h-[42px] items-center border-b px-3.5";

export const PROBLEM_ROW_GRID_CLASS: Record<ProblemListLayout, string> = {
  compact: "grid-cols-[22px_34px_minmax(0,1fr)_14px] gap-x-1.5",
  regular: "grid-cols-[22px_40px_minmax(0,1fr)_70px] gap-x-2",
  wide: "grid-cols-[22px_44px_minmax(0,1.5fr)_minmax(0,1fr)_76px] gap-x-2",
};

export const PROBLEM_ROW_SKELETON_TITLE_WIDTHS = [
  62, 78, 54, 70, 86, 48, 66, 74, 58, 82, 52, 68, 76, 60, 72,
];
