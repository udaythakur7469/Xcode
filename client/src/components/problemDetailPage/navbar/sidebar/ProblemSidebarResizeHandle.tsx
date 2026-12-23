"use client";

// ─────────────────────────────────────────────────────────────
// ProblemSidebarResizeHandle Component
// The draggable strip on the Problem List sidebar's right edge. Pointer,
// keyboard (left / right arrows) and double-click (reset) handlers come
// from useProblemSidebarResize
// Place this file at: src/components/problemDetailPage/navbar/sidebar/ProblemSidebarResizeHandle.tsx
// ─────────────────────────────────────────────────────────────

import React, { useRef } from "react";
import { useMotionValueEvent, type MotionValue } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  PROBLEM_SIDEBAR_MAX_WIDTH,
  PROBLEM_SIDEBAR_MIN_WIDTH,
} from "@/constants/problemSidebar";

interface ProblemSidebarResizeHandleProps {
  width: MotionValue<number>;
  isDragging: boolean;
  handlers: React.HTMLAttributes<HTMLDivElement>;
}

const ProblemSidebarResizeHandle: React.FC<ProblemSidebarResizeHandleProps> = ({
  width,
  isDragging,
  handlers,
}) => {
  const handleRef = useRef<HTMLDivElement>(null);

  // Updated on the element directly: re-rendering on every pixel of a drag
  // just to refresh an aria attribute would be wasteful
  useMotionValueEvent(width, "change", (latest) => {
    handleRef.current?.setAttribute(
      "aria-valuenow",
      String(Math.round(latest)),
    );
  });

  return (
    <div
      ref={handleRef}
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize problem list. Double-click to reset."
      aria-valuemin={PROBLEM_SIDEBAR_MIN_WIDTH}
      aria-valuemax={PROBLEM_SIDEBAR_MAX_WIDTH}
      aria-valuenow={Math.round(width.get())}
      tabIndex={0}
      className="group absolute -right-[5px] top-0 z-10 h-full w-[10px] cursor-col-resize touch-none outline-none"
      {...handlers}
    >
      <span
        className={cn(
          "absolute inset-y-0 left-1 w-[2px] bg-transparent transition-colors group-hover:bg-brand group-focus-visible:bg-brand",
          isDragging && "bg-brand",
        )}
      />
    </div>
  );
};

export default ProblemSidebarResizeHandle;
