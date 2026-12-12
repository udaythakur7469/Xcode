"use client";

// ─────────────────────────────────────────────────────────────
// NavArrowButton Component
// One of the two arrows next to "Problem List" in the navbar. Shows which
// problem it leads to on hover, and explains itself when it is inactive
// Place this file at: src/components/problemDetailPage/navbar/problemNavigation/NavArrowButton.tsx
// ─────────────────────────────────────────────────────────────

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import type { AdjacentProblem } from "@/types/problemList";

type NavArrowDirection = "previous" | "next";

const ARROW_CONFIG = {
  previous: {
    label: "Previous problem",
    hintPrefix: "Previous",
    shortcut: "Alt + P",
    emptyHint: "This are no problems before this",
    Icon: ChevronLeft,
  },
  next: {
    label: "Next problem",
    hintPrefix: "Next",
    shortcut: "Alt + N",
    emptyHint: "This are no problems after this",
    Icon: ChevronRight,
  },
} as const;

interface NavArrowButtonProps {
  direction: NavArrowDirection;
  // null at the first / last problem, and until the lookup has arrived
  target: AdjacentProblem | null;
  isLoading: boolean;
  onNavigate: (target: AdjacentProblem) => void;
}

const NavArrowButton: React.FC<NavArrowButtonProps> = ({
  direction,
  target,
  isLoading,
  onNavigate,
}) => {
  const { label, hintPrefix, shortcut, emptyHint, Icon } =
    ARROW_CONFIG[direction];

  const hint = target
    ? `${hintPrefix}: ${target.id}. ${target.title} (${shortcut})`
    : isLoading
      ? "Loading…"
      : emptyHint;

  // aria-disabled (not `disabled`) so the HoverCard can still explain
  // why the arrow is inactive
  return (
    <HoverCard openDelay={200}>
      <HoverCardTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-disabled={!target}
          className={`flex justify-center items-center rounded-md px-1 bg-secondary h-8 w-8 ${
            target
              ? "cursor-pointer hover:bg-secondary/80"
              : "cursor-not-allowed opacity-50"
          }`}
          onClick={() => target && onNavigate(target)}
        >
          <Icon className="h-4 w-4" />
        </button>
      </HoverCardTrigger>
      <HoverCardContent className="p-1 px-2">{hint}</HoverCardContent>
    </HoverCard>
  );
};

export default NavArrowButton;
