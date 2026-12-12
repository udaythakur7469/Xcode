// ─────────────────────────────────────────────────────────────
// Adjacent Problems Service
// Fetches the previous / next problem (by problem id) for a problem
// title and keeps a short in-memory cache of the answers
// Place this file at: src/services/adjacentProblemsService.ts
// ─────────────────────────────────────────────────────────────

import axios from "@/lib/axiosInstance";
import type { AdjacentProblems } from "@/types/problemList";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

// Neighbours only change when a problem is added, so a short cache is
// plenty: stepping back and forth between problems becomes instant
const ADJACENT_CACHE_TTL_MS = 5 * 60 * 1000;

const adjacentCache = new Map<
  string,
  { problems: AdjacentProblems; cachedAt: number }
>();

export const getCachedAdjacentProblems = (
  title: string,
): AdjacentProblems | null => {
  const entry = adjacentCache.get(title);
  if (!entry) return null;

  if (Date.now() - entry.cachedAt > ADJACENT_CACHE_TTL_MS) {
    adjacentCache.delete(title);
    return null;
  }

  return entry.problems;
};

export const cacheAdjacentProblems = (
  title: string,
  problems: AdjacentProblems,
): void => {
  adjacentCache.set(title, { problems, cachedAt: Date.now() });
};

export const fetchAdjacentProblems = async (
  title: string,
  signal?: AbortSignal,
): Promise<AdjacentProblems> => {
  const response = await axios.get(`${API_URL}/problem/adjacent`, {
    params: { title },
    signal,
  });

  const { prev = null, next = null } = response.data.data ?? {};
  return { prev, next };
};

// Warms the cache for the problems the arrows lead to, so the NEXT click
// after navigating is instant too. A failure here changes nothing
export const prefetchAdjacentProblems = (title: string | undefined): void => {
  if (!title || getCachedAdjacentProblems(title)) return;

  fetchAdjacentProblems(title)
    .then((problems) => cacheAdjacentProblems(title, problems))
    .catch(() => {});
};
