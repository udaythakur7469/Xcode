import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpenCheck } from "lucide-react";
import axios from "@/lib/axiosInstance";
import type { CommandBarEntry } from "./commandBarTypes";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const SEARCH_DEBOUNCE_MS = 250;
const MAX_RESULTS = 8;

type SearchedProblem = {
  title: string;
  difficulty: "easy" | "medium" | "hard";
};

type SearchResponse = {
  // The query these results answer
  query: string;
  results: SearchedProblem[];
  failed: boolean;
};

const EMPTY_RESPONSE: SearchResponse = {
  query: "",
  results: [],
  failed: false,
};

/**
 * Live-searches the real problems table through /problem/searchProblems.
 * State is local to the command bar, so searching here does not change the
 * Problems page results, and a slow reply to an old query is discarded.
 */
export function useCommandBarProblemSearch(
  searchQuery: string,
  onNavigate: () => void,
) {
  const router = useRouter();
  const [response, setResponse] = useState<SearchResponse>(EMPTY_RESPONSE);
  const query = searchQuery.trim();

  useEffect(() => {
    if (!query) {
      setResponse(EMPTY_RESPONSE);
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      try {
        const { data } = await axios.get<SearchedProblem[]>(
          `${API_URL}/problem/searchProblems`,
          { params: { query }, signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        setResponse({ query, results: data, failed: false });
      } catch {
        if (controller.signal.aborted) return;
        setResponse({ query, results: [], failed: true });
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  const items = useMemo(() => {
    return response.results.slice(0, MAX_RESULTS).map(
      (problem): CommandBarEntry => ({
        id: `problem-${problem.title}`,
        title: problem.title,
        subtitle: `${problem.difficulty[0].toUpperCase()}${problem.difficulty.slice(1)} problem`,
        icon: BookOpenCheck,
        kind: "problem",
        difficulty: problem.difficulty,
        onSelect: () => {
          router.push(
            `/problems/problem-detail?title=${encodeURIComponent(problem.title)}`,
          );
          onNavigate();
        },
      }),
    );
  }, [response.results, router, onNavigate]);

  // Derived during render, so the loader shows from the first keystroke
  // (debounce included) and old results never appear under a new query.
  const isLoading = query !== "" && response.query !== query;
  const isCurrent = query !== "" && !isLoading;

  return {
    items: isCurrent ? items : [],
    isLoading,
    hasError: isCurrent && response.failed,
  };
}
