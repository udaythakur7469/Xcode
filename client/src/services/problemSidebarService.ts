// ─────────────────────────────────────────────────────────────
// Problem Sidebar Service
// Width rules for the Problem List sidebar: default size, limits, drag
// resistance and which row layout fits a given width
// Place this file at: src/services/problemSidebarService.ts
// ─────────────────────────────────────────────────────────────

import {
  PROBLEM_LIST_COMPACT_MAX_WIDTH,
  PROBLEM_LIST_WIDE_MIN_WIDTH,
} from "@/constants/problemList";
import {
  PROBLEM_SIDEBAR_DEFAULT_MAX_WIDTH,
  PROBLEM_SIDEBAR_DEFAULT_VIEWPORT_RATIO,
  PROBLEM_SIDEBAR_MAX_VIEWPORT_RATIO,
  PROBLEM_SIDEBAR_MAX_WIDTH,
  PROBLEM_SIDEBAR_MIN_WIDTH,
  PROBLEM_SIDEBAR_MOBILE_BREAKPOINT,
  PROBLEM_SIDEBAR_OVERSHOOT_LIMIT,
  PROBLEM_SIDEBAR_OVERSHOOT_RESISTANCE,
} from "@/constants/problemSidebar";
import type { ProblemListLayout } from "@/types/problemList";

export const isMobileViewport = (): boolean =>
  window.innerWidth <= PROBLEM_SIDEBAR_MOBILE_BREAKPOINT;

// Phones get the full width, everything else 42% of the screen within limits
export const getDefaultSidebarWidth = (): number => {
  if (isMobileViewport()) return window.innerWidth;

  return Math.round(
    Math.min(
      PROBLEM_SIDEBAR_DEFAULT_MAX_WIDTH,
      Math.max(
        PROBLEM_SIDEBAR_MIN_WIDTH,
        window.innerWidth * PROBLEM_SIDEBAR_DEFAULT_VIEWPORT_RATIO,
      ),
    ),
  );
};

export const getMaxSidebarWidth = (): number =>
  isMobileViewport()
    ? window.innerWidth
    : Math.min(
        PROBLEM_SIDEBAR_MAX_WIDTH,
        window.innerWidth * PROBLEM_SIDEBAR_MAX_VIEWPORT_RATIO,
      );

export const clampSidebarWidth = (width: number): number =>
  Math.round(
    Math.min(getMaxSidebarWidth(), Math.max(PROBLEM_SIDEBAR_MIN_WIDTH, width)),
  );

// Within the limits the width follows the pointer exactly; past them it
// stretches only a fraction of the distance (up to a cap)
export const applySidebarResistance = (rawWidth: number): number => {
  const max = getMaxSidebarWidth();

  if (rawWidth < PROBLEM_SIDEBAR_MIN_WIDTH) {
    return (
      PROBLEM_SIDEBAR_MIN_WIDTH -
      Math.min(
        PROBLEM_SIDEBAR_OVERSHOOT_LIMIT,
        (PROBLEM_SIDEBAR_MIN_WIDTH - rawWidth) *
          PROBLEM_SIDEBAR_OVERSHOOT_RESISTANCE,
      )
    );
  }

  if (rawWidth > max) {
    return (
      max +
      Math.min(
        PROBLEM_SIDEBAR_OVERSHOOT_LIMIT,
        (rawWidth - max) * PROBLEM_SIDEBAR_OVERSHOOT_RESISTANCE,
      )
    );
  }

  return rawWidth;
};

export const getLayoutForWidth = (width: number): ProblemListLayout => {
  if (width >= PROBLEM_LIST_WIDE_MIN_WIDTH) return "wide";
  if (width <= PROBLEM_LIST_COMPACT_MAX_WIDTH) return "compact";
  return "regular";
};
