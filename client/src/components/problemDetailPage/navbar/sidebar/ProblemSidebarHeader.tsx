"use client";

// ─────────────────────────────────────────────────────────────
// ProblemSidebarHeader Component
// Top of the Problem List sidebar: title (links to the full /problems
// page), solved progress for logged-in users or a login prompt for guests,
// and the close button
// Place this file at: src/components/problemDetailPage/navbar/sidebar/ProblemSidebarHeader.tsx
// ─────────────────────────────────────────────────────────────

import React from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProblemStore } from "@/features/problemStore";
import { useUserStore } from "@/features/userStore";

interface ProblemSidebarHeaderProps {
  onClose: () => void;
  // Opens the login dialog (guests clicking "Log in to track progress")
  onRequestLogin: () => void;
}

const ProblemSidebarHeader: React.FC<ProblemSidebarHeaderProps> = ({
  onClose,
  onRequestLogin,
}) => {
  const router = useRouter();
  const isAuthenticated = useUserStore((s) => s.isUserAuthenticated);
  const summary = useProblemStore((s) => s.navSummary);

  const solvedPercent =
    isAuthenticated && summary && summary.total > 0
      ? (summary.solved / summary.total) * 100
      : 0;

  return (
    <>
      <div className="flex flex-none items-center gap-3 px-3.5 py-3">
        <button
          type="button"
          onClick={() => router.push("/problems")}
          title="Open the full problem list"
          className="group flex items-center gap-1 rounded-md text-lg font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Problems
          <ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
        </button>

        <div className="ml-auto min-w-0 truncate text-sm text-muted-foreground">
          {isAuthenticated ? (
            summary && (
              <>
                <span className="font-semibold text-foreground">
                  {summary.solved}
                </span>{" "}
                / {summary.total} solved
              </>
            )
          ) : (
            <button
              type="button"
              onClick={onRequestLogin}
              className="text-brand outline-none hover:underline focus-visible:underline"
            >
              Log in to track progress
            </button>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 flex-none"
          aria-label="Close problem list"
          onClick={onClose}
        >
          <X />
        </Button>
      </div>

      {/* Progress track: always rendered so logging in doesn't shift anything.
          It replaces the header's bottom border, and the fill is exactly as
          thick as the track */}
      <div className="h-[6px] flex-none bg-zinc-300 dark:bg-zinc-700">
        <motion.div
          aria-hidden="true"
          className="h-full rounded-full"
          style={{
            background: "linear-gradient(90deg, #22c55e 0%, #4ade80 100%)",
          }}
          initial={false}
          animate={{ width: `${solvedPercent}%` }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </>
  );
};

export default ProblemSidebarHeader;
