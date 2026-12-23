// ─────────────────────────────────────────────────────────────
// Problem List Service
// API call, request params and sessionStorage persistence for the
// Problem List sidebar
// Place this file at: src/services/problemListService.ts
// ─────────────────────────────────────────────────────────────

import axios from "@/lib/axiosInstance";
import { isAxiosError } from "axios";
import {
  DEFAULT_PROBLEM_LIST_FILTERS,
  PROBLEM_DIFFICULTY_OPTIONS,
  PROBLEM_LIST_FILTERS_STORAGE_KEY,
  PROBLEM_STATUS_OPTIONS,
} from "@/constants/problemList";
import type {
  ProblemDifficulty,
  ProblemListFilters,
  ProblemListParams,
  ProblemListResponse,
  ProblemStatusFilter,
} from "@/types/problemList";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

// ── Filters in sessionStorage ────────────────────────────────

// sessionStorage can be edited by the user, so never trust its shape
export const sanitizeProblemListFilters = (
  raw: unknown,
): ProblemListFilters => {
  const value = (raw ?? {}) as Partial<ProblemListFilters>;

  return {
    query: typeof value.query === "string" ? value.query : "",
    status: PROBLEM_STATUS_OPTIONS.some(
      (option) => option.value === value.status,
    )
      ? (value.status as ProblemStatusFilter)
      : "all",
    difficulties: Array.isArray(value.difficulties)
      ? value.difficulties.filter(
          (difficulty): difficulty is ProblemDifficulty =>
            PROBLEM_DIFFICULTY_OPTIONS.some(
              (option) => option.value === difficulty,
            ),
        )
      : [],
    tags: Array.isArray(value.tags)
      ? value.tags.filter((tag): tag is string => typeof tag === "string")
      : [],
  };
};

// Safe on the server (no sessionStorage there) and when storage is blocked
export const readStoredProblemListFilters = (): ProblemListFilters => {
  try {
    if (typeof window === "undefined") return DEFAULT_PROBLEM_LIST_FILTERS;

    const raw = window.sessionStorage.getItem(PROBLEM_LIST_FILTERS_STORAGE_KEY);
    return raw
      ? sanitizeProblemListFilters(JSON.parse(raw))
      : DEFAULT_PROBLEM_LIST_FILTERS;
  } catch {
    return DEFAULT_PROBLEM_LIST_FILTERS;
  }
};

export const writeStoredProblemListFilters = (
  filters: ProblemListFilters,
): void => {
  try {
    if (typeof window === "undefined") return;

    window.sessionStorage.setItem(
      PROBLEM_LIST_FILTERS_STORAGE_KEY,
      JSON.stringify(filters),
    );
  } catch {
    // Storage unavailable (private mode / quota) - filters just won't persist
  }
};

// ── API ──────────────────────────────────────────────────────

export const buildProblemListParams = (
  filters: ProblemListFilters,
  isAuthenticated: boolean,
  { limit, cursor }: ProblemListParams,
): Record<string, string | number> => {
  const params: Record<string, string | number> = { limit };

  if (cursor != null) params.cursor = cursor;

  const query = filters.query.trim();
  if (query) params.q = query;

  if (filters.difficulties.length) {
    params.difficulty = filters.difficulties.join(",");
  }

  if (filters.tags.length) params.tags = filters.tags.join(",");

  // Guests have no solved / attempted data and the server ignores the
  // status filter for them, so it is not even sent
  if (isAuthenticated && filters.status !== "all") {
    params.status = filters.status;
  }

  return params;
};

export const fetchProblemList = async (
  params: Record<string, string | number>,
  signal: AbortSignal,
): Promise<ProblemListResponse> => {
  const response = await axios.get(`${API_URL}/problem/navigationList`, {
    params,
    signal,
  });

  return response.data as ProblemListResponse;
};

export const getProblemListErrorMessage = (error: unknown): string =>
  (isAxiosError(error) && error.response?.data?.message) ||
  "Couldn't load problems.";
