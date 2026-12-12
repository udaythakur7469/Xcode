"use client";

// ─────────────────────────────────────────────────────────────
// ProblemNavArrows Component
// The previous / next problem arrows in the navbar. Looks up the
// neighbours (by problem id) of the problem in the URL and wires up the
// Alt + P / Alt + N shortcuts
// Place this file at: src/components/problemDetailPage/navbar/problemNavigation/ProblemNavArrows.tsx
// ─────────────────────────────────────────────────────────────

import React from "react";
import { useRouter } from "next/navigation";
import NavArrowButton from "./NavArrowButton";
import { useAdjacentProblems } from "@/hooks/useAdjacentProblems";
import { useProblemNavigationShortcuts } from "@/hooks/useProblemNavigationShortcuts";
import { getProblemDetailUrl } from "@/services/problemUrlService";
import type { AdjacentProblem } from "@/types/problemList";

interface ProblemNavArrowsProps {
  // The ?title= of the problem that is open
  problemTitle: string | null;
}

const ProblemNavArrows: React.FC<ProblemNavArrowsProps> = ({
  problemTitle,
}) => {
  const router = useRouter();

  // Both stay null until the lookup for THIS title has arrived, so the
  // arrows can never act on the previous problem's neighbours
  const { prev, next, isLoading } = useAdjacentProblems(problemTitle);

  useProblemNavigationShortcuts(prev, next);

  const goToProblem = (target: AdjacentProblem) => {
    router.push(getProblemDetailUrl(target.title));
  };

  return (
    <>
      <NavArrowButton
        direction="previous"
        target={prev}
        isLoading={isLoading}
        onNavigate={goToProblem}
      />
      <NavArrowButton
        direction="next"
        target={next}
        isLoading={isLoading}
        onNavigate={goToProblem}
      />
    </>
  );
};

export default ProblemNavArrows;
