"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  animate,
  useMotionValue,
  useMotionValueEvent,
  type AnimationPlaybackControls,
} from "framer-motion";
import {
  PROBLEM_SIDEBAR_KEYBOARD_RESIZE_STEP,
  PROBLEM_SIDEBAR_SPRING,
} from "@/constants/problemSidebar";
import {
  applySidebarResistance,
  clampSidebarWidth,
  getDefaultSidebarWidth,
  getLayoutForWidth,
  isMobileViewport,
} from "@/services/problemSidebarService";
import type { ProblemListLayout } from "@/types/problemList";

/**
 * Width of the Problem List sidebar: follows the screen by default, can be
 * dragged (or arrow-keyed) from its right edge, stretches with resistance
 * past its limits and springs back, and snaps back to the default on
 * double-click. The sidebar unmounts on close, so every open starts at the
 * default width again.
 *
 * `layout` only changes when the width crosses a breakpoint, so the rows
 * re-render three times at most while dragging, not once per pixel.
 */
export function useProblemSidebarResize() {
  const [initialWidth] = useState(getDefaultSidebarWidth);
  const width = useMotionValue(initialWidth);

  const widthAnimationRef = useRef<AnimationPlaybackControls | null>(null);
  // Once the user resized by hand, window resizes only clamp the width
  const hasManualWidthRef = useRef(false);

  const [layout, setLayout] = useState<ProblemListLayout>(() =>
    getLayoutForWidth(initialWidth),
  );
  const [isMobile, setIsMobile] = useState(() => isMobileViewport());
  const [isDragging, setIsDragging] = useState(false);

  useMotionValueEvent(width, "change", (latest) => {
    const next = getLayoutForWidth(latest);
    setLayout((previous) => (previous === next ? previous : next));
  });

  const animateWidthTo = useCallback(
    (target: number, onComplete?: () => void) => {
      widthAnimationRef.current?.stop();
      widthAnimationRef.current = animate(width, target, {
        ...PROBLEM_SIDEBAR_SPRING,
        onComplete,
      });
    },
    [width],
  );

  // Keep the width sensible when the window itself is resized
  useEffect(() => {
    const onResize = () => {
      setIsMobile(isMobileViewport());
      widthAnimationRef.current?.stop();

      if (isMobileViewport() || !hasManualWidthRef.current) {
        width.set(getDefaultSidebarWidth());
      } else {
        width.set(clampSidebarWidth(width.get()));
      }
    };

    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [width]);

  // Never leave the page stuck in "resizing" if the sidebar unmounts mid-drag
  useEffect(
    () => () => {
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    },
    [],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    widthAnimationRef.current?.stop();
    hasManualWidthRef.current = true;
    setIsDragging(true);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;

    // The sidebar is anchored to the left edge, so the pointer's x IS the width
    width.set(applySidebarResistance(e.clientX));
  };

  const handlePointerEnd = () => {
    setIsDragging(false);
    document.body.style.userSelect = "";
    document.body.style.cursor = "";

    // Released while stretched past a limit: spring back to it
    const current = width.get();
    const clamped = clampSidebarWidth(current);
    if (Math.abs(current - clamped) > 0.5) animateWidthTo(clamped);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;

    e.preventDefault();
    hasManualWidthRef.current = true;

    const step =
      e.key === "ArrowRight"
        ? PROBLEM_SIDEBAR_KEYBOARD_RESIZE_STEP
        : -PROBLEM_SIDEBAR_KEYBOARD_RESIZE_STEP;
    width.set(clampSidebarWidth(width.get() + step));
  };

  const handleDoubleClick = () => {
    hasManualWidthRef.current = false;
    animateWidthTo(getDefaultSidebarWidth());
  };

  return {
    width,
    layout,
    isMobile,
    isDragging,
    resizeHandlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerEnd,
      onPointerCancel: handlePointerEnd,
      onDoubleClick: handleDoubleClick,
      onKeyDown: handleKeyDown,
    },
  };
}
