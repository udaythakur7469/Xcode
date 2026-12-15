"use client";

import React from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Transition,
} from "framer-motion";
import { AlertTriangle, Info, X } from "lucide-react";
import { PreviewWarningEntry } from "@/hooks/usePreviewWarnings";

type PreviewWarningsListProps = {
  // Whether the warnings panel is open (the "Show warnings" state).
  isOpen: boolean;
  warnings: PreviewWarningEntry[];
  onDismiss: (index: number) => void;
};

const EASE = [0.4, 0, 0.2, 1] as const;
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const PreviewWarningsList: React.FC<PreviewWarningsListProps> = ({
  isOpen,
  warnings,
  onDismiss,
}) => {
  const reduceMotion = useReducedMotion();

  // With "reduce motion" turned on in the device settings, everything is instant.
  const timing = (
    duration: number,
    options: { delay?: number; ease?: readonly [number, number, number, number] } = {},
  ): Transition =>
    reduceMotion
      ? { duration: 0 }
      : {
          duration,
          delay: options.delay ?? 0,
          ease: options.ease ?? EASE,
        };

  const isEmpty = warnings.length === 0;

  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          key="warnings-panel"
          className="shrink-0 overflow-hidden"
          initial={{ height: 0, opacity: 0 }}
          // Show: height 0 -> auto with a fade. When the last warning is
          // dismissed the panel closes a moment later, while that row fades.
          animate={{
            height: isEmpty ? 0 : "auto",
            opacity: isEmpty ? 0 : 1,
            transition: isEmpty ? timing(0.3, { delay: 0.08 }) : timing(0.22),
          }}
          // Hide
          exit={{ height: 0, opacity: 0, transition: timing(0.22) }}
        >
          <div className="px-5 pt-3 pb-0.5">
            {/* The nested AnimatePresence keeps each row's own exit separate
                from the panel's, so hiding the panel does not replay the
                per-row dismiss animation. */}
            <AnimatePresence initial={false}>
              {warnings.map(({ warning, index }) => (
                <motion.div
                  key={index}
                  className="overflow-hidden pb-1.5"
                  // 2. The freed space collapses shortly after the fade starts,
                  // so the rows below glide up.
                  exit={{
                    height: 0,
                    paddingBottom: 0,
                    transition: timing(0.3, { delay: 0.06 }),
                  }}
                >
                  <motion.div
                    // 1. The row fades and slides right first.
                    exit={{
                      opacity: 0,
                      x: 28,
                      transition: timing(0.22, { ease: EASE_OUT }),
                    }}
                    className={`flex items-start gap-2 text-xs pl-3 pr-2 py-2 rounded-md ${
                      warning.severity === "warn"
                        ? "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20"
                        : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                    }`}
                  >
                    {warning.severity === "warn" ? (
                      <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                    ) : (
                      <Info size={13} className="mt-0.5 shrink-0" />
                    )}
                    <span className="flex-1">{warning.message}</span>
                    <button
                      onClick={() => onDismiss(index)}
                      aria-label="Dismiss warning"
                      className="shrink-0 opacity-60 hover:opacity-100 transition-opacity p-0.5 rounded hover:bg-foreground/10"
                    >
                      <X size={13} />
                    </button>
                  </motion.div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default PreviewWarningsList;
