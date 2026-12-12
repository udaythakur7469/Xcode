"use client";

// ─────────────────────────────────────────────────────────────
// ProblemFiltersPopover Component
// The animated panel that opens under the toolbar with the status,
// difficulty and topic filters, a "Reset all" button and a close button.
// Closes on an outside click
// Place this file at: src/components/problemDetailPage/navbar/sidebar/problemList/ProblemFiltersPopover.tsx
// ─────────────────────────────────────────────────────────────

import React, { useEffect, useRef, type RefObject } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PROBLEM_FILTERS_POPOVER_TRANSITION } from "@/constants/problemSidebar";
import { useProblemListFilters } from "@/hooks/useProblemListFilters";
import StatusFilter from "./filters/StatusFilter";
import DifficultyFilter from "./filters/DifficultyFilter";
import TopicFilter from "./filters/TopicFilter";

interface ProblemFiltersPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  // The button that opens the popover: clicking it is not an "outside" click
  triggerRef: RefObject<HTMLButtonElement>;
  onRequestLogin: () => void;
  // While a login / signup dialog is up, clicks inside it must not count as
  // outside clicks that would close the popover underneath
  isAuthDialogOpen: boolean;
}

const ProblemFiltersPopover: React.FC<ProblemFiltersPopoverProps> = ({
  isOpen,
  onClose,
  triggerRef,
  onRequestLogin,
  isAuthDialogOpen,
}) => {
  const popoverRef = useRef<HTMLDivElement>(null);
  const { canReset, resetFilters } = useProblemListFilters();

  useEffect(() => {
    if (!isOpen || isAuthDialogOpen) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      onClose();
    };

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [isOpen, isAuthDialogOpen, triggerRef, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="filters"
          ref={popoverRef}
          id="problem-list-filters"
          role="group"
          aria-label="Filters"
          initial={{ opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.98 }}
          transition={PROBLEM_FILTERS_POPOVER_TRANSITION}
          style={{ transformOrigin: "top center" }}
          className="absolute inset-x-3 top-full z-20 mt-1 grid max-h-[calc(100vh-160px)] gap-4 overflow-y-auto rounded-xl border bg-popover p-4 text-popover-foreground shadow-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold">Filters</span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!canReset}
                onClick={resetFilters}
              >
                Reset all
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                aria-label="Close filters"
                onClick={() => {
                  onClose();
                  triggerRef.current?.focus();
                }}
              >
                <X />
              </Button>
            </div>
          </div>

          <section>
            <h4 className="mb-1.5 text-xs font-semibold text-muted-foreground">
              Status
            </h4>
            <StatusFilter onRequestLogin={onRequestLogin} />
          </section>

          <section>
            <h4 className="mb-1.5 text-xs font-semibold text-muted-foreground">
              Difficulty
            </h4>
            <DifficultyFilter />
          </section>

          <section>
            <h4 className="mb-1.5 text-xs font-semibold text-muted-foreground">
              Topics
            </h4>
            <TopicFilter />
          </section>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ProblemFiltersPopover;
