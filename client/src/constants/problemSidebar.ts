// ─────────────────────────────────────────────────────────────
// Problem Sidebar Constants
// Sizing and animation settings for the problem-detail page's
// Problem List sidebar
// Place this file at: src/constants/problemSidebar.ts
// ─────────────────────────────────────────────────────────────

// ── Sizing ───────────────────────────────────────────────────
// The default width follows the screen (42% of it, between 320 and 600px)
// and the sidebar can be dragged between MIN and MAX from its right edge.
// On a phone-sized screen it fills the width and the drag handle is hidden

export const PROBLEM_SIDEBAR_MIN_WIDTH = 320;
export const PROBLEM_SIDEBAR_MAX_WIDTH = 900;
export const PROBLEM_SIDEBAR_MAX_VIEWPORT_RATIO = 0.9;
export const PROBLEM_SIDEBAR_DEFAULT_MAX_WIDTH = 600;
export const PROBLEM_SIDEBAR_DEFAULT_VIEWPORT_RATIO = 0.42;
export const PROBLEM_SIDEBAR_MOBILE_BREAKPOINT = 700;

// Width change per arrow key press on the resize handle
export const PROBLEM_SIDEBAR_KEYBOARD_RESIZE_STEP = 24;

// Dragging past a limit stretches with resistance, then springs back
export const PROBLEM_SIDEBAR_OVERSHOOT_LIMIT = 60;
export const PROBLEM_SIDEBAR_OVERSHOOT_RESISTANCE = 0.3;

// ── Animation ────────────────────────────────────────────────

export const PROBLEM_SIDEBAR_SPRING = {
  type: "spring",
  stiffness: 420,
  damping: 40,
} as const;

export const PROBLEM_SIDEBAR_BACKDROP_TRANSITION = {
  duration: 0.25,
  ease: "easeInOut",
} as const;

export const PROBLEM_FILTERS_POPOVER_TRANSITION = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1],
} as const;
