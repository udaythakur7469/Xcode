"use client";

import { useEffect, useState } from "react";
import { isCancel } from "axios";
import {
  cacheAdjacentProblems,
  fetchAdjacentProblems,
  getCachedAdjacentProblems,
  prefetchAdjacentProblems,
} from "@/services/adjacentProblemsService";
import type { AdjacentProblems } from "@/types/problemList";

/**
 * Previous / next problem (by problem id, across ALL problems) for the
 * problem identified by `title` - the title in the URL, so the answer is
 * available the moment the URL changes instead of after the problem
 * details finish loading.
 *
 * While the neighbours for the current title are not known yet
 * (`isLoading`) both are null, so the arrows stay disabled instead of
 * pointing at the previous problem's neighbours.
 */
export function useAdjacentProblems(title: string | null) {
  const [result, setResult] = useState<{
    forTitle: string;
    problems: AdjacentProblems;
  } | null>(null);
  const [failedTitle, setFailedTitle] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!title) return;

    const cached = getCachedAdjacentProblems(title);
    if (cached) {
      setResult({ forTitle: title, problems: cached });
      prefetchAdjacentProblems(cached.prev?.title);
      prefetchAdjacentProblems(cached.next?.title);
      return;
    }

    const controller = new AbortController();
    fetchAdjacentProblems(title, controller.signal)
      .then((problems) => {
        cacheAdjacentProblems(title, problems);
        setFailedTitle(null);
        setResult({ forTitle: title, problems });
        prefetchAdjacentProblems(problems.prev?.title);
        prefetchAdjacentProblems(problems.next?.title);
      })
      .catch((error) => {
        if (isCancel(error)) return;
        setFailedTitle(title);
      });

    return () => controller.abort();
  }, [title, attempt]);

  // If the lookup failed because the connection dropped, try again as soon
  // as it comes back instead of leaving the arrows disabled
  useEffect(() => {
    if (!failedTitle) return;

    const retry = () => {
      setFailedTitle(null);
      setAttempt((value) => value + 1);
    };

    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [failedTitle]);

  const isReady = !!title && result?.forTitle === title;

  return {
    prev: isReady ? result.problems.prev : null,
    next: isReady ? result.problems.next : null,
    isLoading: !!title && !isReady && failedTitle !== title,
  };
}
