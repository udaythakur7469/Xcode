"use client";

import React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, Info } from "lucide-react";

type PreviewWarningsToggleProps = {
  count: number;
  // True when at least one remaining warning has the "warn" severity.
  hasWarnSeverity: boolean;
  isShown: boolean;
  onToggle: () => void;
};

const PreviewWarningsToggle: React.FC<PreviewWarningsToggleProps> = ({
  count,
  hasWarnSeverity,
  isShown,
  onToggle,
}) => {
  const reduceMotion = useReducedMotion();

  const toneClass = hasWarnSeverity
    ? isShown
      ? "bg-yellow-500/20 text-yellow-400"
      : "text-yellow-400/80 hover:bg-yellow-500/10 hover:text-yellow-400"
    : isShown
      ? "bg-blue-500/20 text-blue-400"
      : "text-blue-400/80 hover:bg-blue-500/10 hover:text-blue-400";

  // The button is not rendered when there are no remaining warnings. When the
  // last one is dismissed it fades and shrinks out instead of vanishing.
  return (
    <AnimatePresence initial={false}>
      {count > 0 && (
        <motion.button
          key="warnings-toggle"
          onClick={onToggle}
          aria-expanded={isShown}
          exit={{
            opacity: 0,
            scale: 0.95,
            transition: { duration: reduceMotion ? 0 : 0.15 },
          }}
          // Colour changes ease over 0.2s.
          className={`flex items-center gap-1 whitespace-nowrap text-xs px-2.5 py-1 rounded transition-colors duration-200 motion-reduce:transition-none ${toneClass}`}
        >
          {hasWarnSeverity ? <AlertTriangle size={12} /> : <Info size={12} />}
          {isShown ? "Hide warnings" : "Show warnings"} ({count})
        </motion.button>
      )}
    </AnimatePresence>
  );
};

export default PreviewWarningsToggle;
