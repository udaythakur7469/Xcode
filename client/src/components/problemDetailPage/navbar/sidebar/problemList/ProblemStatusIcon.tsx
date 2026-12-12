"use client";

// ─────────────────────────────────────────────────────────────
// ProblemStatusIcon Component
// Check for solved problems, half-filled circle for attempted ones.
// "Unsolved" is deliberately blank so the list stays quiet for problems
// the user has never touched
// Place this file at: src/components/problemDetailPage/navbar/sidebar/problemList/ProblemStatusIcon.tsx
// ─────────────────────────────────────────────────────────────

import React from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import type { ProblemListStatus } from "@/types/problemList";

interface ProblemStatusIconProps {
  status: ProblemListStatus | null;
  // true for a moment after logging in, so the icon pops in
  shouldReveal: boolean;
}

const AttemptedIcon: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    className="block text-yellow-500"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8" />
    <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
  </svg>
);

const ProblemStatusIcon: React.FC<ProblemStatusIconProps> = ({
  status,
  shouldReveal,
}) => {
  if (status !== "solved" && status !== "attempted") return null;

  return (
    <motion.span
      className="flex"
      // Only pops in right after logging in; on every other mount (scrolling
      // in a new page) the icon is simply there
      initial={shouldReveal ? { scale: 0, opacity: 0 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 22 }}
    >
      {status === "solved" ? (
        <Check className="block h-4 w-4 text-green-500" strokeWidth={3} />
      ) : (
        <AttemptedIcon />
      )}
    </motion.span>
  );
};

export default ProblemStatusIcon;
