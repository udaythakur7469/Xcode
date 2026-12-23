"use client";

// ─────────────────────────────────────────────────────────────
// ProblemSidebarPanel Component
// The sliding panel of the Problem List sidebar. Only assembles the pieces
// (header, toolbar, list, resize handle) and wires up the hooks that give
// it its behaviour: resizing, focus trap and keyboard shortcuts
// Place this file at: src/components/problemDetailPage/navbar/sidebar/ProblemSidebarPanel.tsx
// ─────────────────────────────────────────────────────────────

import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import { PROBLEM_SIDEBAR_SPRING } from "@/constants/problemSidebar";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { useProblemSidebarResize } from "@/hooks/useProblemSidebarResize";
import { useProblemSidebarShortcuts } from "@/hooks/useProblemSidebarShortcuts";
import ProblemSidebarHeader from "./ProblemSidebarHeader";
import ProblemSidebarResizeHandle from "./ProblemSidebarResizeHandle";
import ProblemListToolbar from "./problemList/ProblemListToolbar";
import ProblemListBody from "./problemList/ProblemListBody";

interface ProblemSidebarPanelProps {
  onClose: () => void;
  onRequestLogin: () => void;
  // true while a login / signup dialog is on top of the sidebar
  isAuthDialogOpen: boolean;
}

const ProblemSidebarPanel: React.FC<ProblemSidebarPanelProps> = ({
  onClose,
  onRequestLogin,
  isAuthDialogOpen,
}) => {
  const panelRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  const { width, layout, isMobile, isDragging, resizeHandlers } =
    useProblemSidebarResize();

  useFocusTrap(panelRef, {
    isActive: !isAuthDialogOpen,
    initialFocusRef: searchInputRef,
  });

  useProblemSidebarShortcuts({
    isDisabled: isAuthDialogOpen,
    isFiltersOpen,
    searchInputRef,
    onOpenFilters: () => setIsFiltersOpen(true),
    onCloseFilters: () => setIsFiltersOpen(false),
    onClose,
  });

  return (
    <motion.aside
      ref={panelRef}
      data-problem-panel=""
      role="dialog"
      aria-modal="true"
      aria-label="Problem list"
      initial={{ x: "-100%" }}
      animate={{ x: 0 }}
      exit={{ x: "-100%" }}
      transition={PROBLEM_SIDEBAR_SPRING}
      style={{ width, maxWidth: "100vw" }}
      className="fixed left-0 top-0 z-50 flex h-full flex-col border-r bg-background shadow-lg"
    >
      <ProblemSidebarHeader onClose={onClose} onRequestLogin={onRequestLogin} />

      <ProblemListToolbar
        layout={layout}
        isFiltersOpen={isFiltersOpen}
        onFiltersOpenChange={setIsFiltersOpen}
        searchInputRef={searchInputRef}
        onRequestLogin={onRequestLogin}
        isAuthDialogOpen={isAuthDialogOpen}
      />

      <ProblemListBody layout={layout} onClose={onClose} />

      {!isMobile && (
        <ProblemSidebarResizeHandle
          width={width}
          isDragging={isDragging}
          handlers={resizeHandlers}
        />
      )}
    </motion.aside>
  );
};

export default ProblemSidebarPanel;
