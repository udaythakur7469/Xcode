"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getProblemDetailUrl } from "@/services/problemUrlService";
import type { AdjacentProblem } from "@/types/problemList";

/**
 * Alt + P opens the previous problem, Alt + N the next one (the same
 * targets as the arrows in the navbar). Uses event.code so it also works
 * on layouts where Alt + letter types a symbol instead of the letter.
 */
export function useProblemNavigationShortcuts(
  prev: AdjacentProblem | null,
  next: AdjacentProblem | null,
) {
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat) return;

      if (e.code === "KeyP") {
        e.preventDefault();
        if (prev) router.push(getProblemDetailUrl(prev.title));
      } else if (e.code === "KeyN") {
        e.preventDefault();
        if (next) router.push(getProblemDetailUrl(next.title));
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [prev, next, router]);
}
