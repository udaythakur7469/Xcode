"use client";

// ─────────────────────────────────────────────────────────────
// ProblemSidebar Component
// Entry point of the Problem List sidebar on the problem-detail page.
// Owns the backdrop, the slide in / out animation and the way into the
// login dialog (the dialogs themselves come from AuthDialogHost)
// Place this file at: src/components/problemDetailPage/navbar/sidebar/ProblemSidebar.tsx
// ─────────────────────────────────────────────────────────────

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PROBLEM_SIDEBAR_BACKDROP_TRANSITION } from "@/constants/problemSidebar";
import { useAuthDialog } from "@/hooks/useAuthDialog";
import ProblemSidebarPanel from "./ProblemSidebarPanel";

type ProblemSidebarProps = {
  onClose: () => void;
  isOpen: boolean;
};

const ProblemSidebar: React.FC<ProblemSidebarProps> = ({ onClose, isOpen }) => {
  // The locked Status filter and "Log in to track progress" open the login
  // dialog right from the panel. The dialogs themselves are rendered once by
  // AuthDialogHost; isAuthDialogOpen is what keeps the panel from treating a
  // click inside one of them as a click outside the panel
  const { openLogin, isAuthDialogOpen } = useAuthDialog();

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="problem-list-backdrop"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.5 }}
          exit={{ opacity: 0 }}
          transition={PROBLEM_SIDEBAR_BACKDROP_TRANSITION}
          className="fixed inset-0 z-40 bg-black"
          onClick={onClose}
        />
      )}
      {isOpen && (
        <ProblemSidebarPanel
          key="problem-list-panel"
          onClose={onClose}
          onRequestLogin={() => openLogin()}
          isAuthDialogOpen={isAuthDialogOpen}
        />
      )}
    </AnimatePresence>
  );
};

export default ProblemSidebar;
