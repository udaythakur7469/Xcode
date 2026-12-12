// ─────────────────────────────────────────────────────────────
// Problem List Types
// Types for the problem-detail page's Problem List sidebar and the
// previous / next problem arrows
// Place this file at: src/types/problemList.ts
// ─────────────────────────────────────────────────────────────

export type ProblemDifficulty = "easy" | "medium" | "hard";

export type ProblemListStatus = "solved" | "attempted" | "unsolved";

export type ProblemStatusFilter = "all" | ProblemListStatus;

// How the rows adapt to the sidebar's current width
export type ProblemListLayout = "compact" | "regular" | "wide";

export interface ProblemListItem {
  id: number;
  title: string;
  difficulty: ProblemDifficulty;
  tags: string[];
  // null for logged-out users
  status: ProblemListStatus | null;
}

export interface ProblemListSummary {
  total: number;
  solved: number;
  attempted: number;
}

// The part of the sidebar's state that is persisted in sessionStorage
export interface ProblemListFilters {
  query: string;
  status: ProblemStatusFilter;
  difficulties: ProblemDifficulty[];
  tags: string[];
}

export interface ProblemListParams {
  limit: number;
  cursor?: number | null;
}

export interface ProblemListResponse {
  data: ProblemListItem[];
  pagination: {
    nextCursor: number | null;
    hasNextPage: boolean;
    // Only sent when the list (re)starts, null on "load more" requests
    total: number | null;
  };
  // Solved / total across ALL problems. null for logged-out users
  summary: ProblemListSummary | null;
}

export interface AdjacentProblem {
  id: number;
  title: string;
}

export interface AdjacentProblems {
  prev: AdjacentProblem | null;
  next: AdjacentProblem | null;
}
