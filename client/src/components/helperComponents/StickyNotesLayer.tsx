"use client";

import React, { useEffect } from "react";
import { useUserStore } from "@/features/userStore";
import {
  flushAllPendingSaves,
  useStickyNoteStore,
} from "@/features/stickyNotesStore";
import StickyNoteDialog from "@/components/problemDetailPage/navbar/stickyNotesSystem/StickyNotesDialog";

// Renders open sticky notes on every page that has the command bar
const StickyNotesLayer: React.FC = () => {
  const { isUserAuthenticated } = useUserStore();
  const { notes, openNoteIds, tempIdMap } = useStickyNoteStore();

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushAllPendingSaves();
    };
    const handleBeforeUnload = () => flushAllPendingSaves();

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, []);

  return (
    <>
      {openNoteIds.map((id) => {
        const resolvedId = tempIdMap[id] ?? id;
        const note = notes.find((n) => n.id === resolvedId);
        if (!note) return null;
        return (
          <StickyNoteDialog
            key={id}
            note={note}
            isAuthenticated={isUserAuthenticated}
          />
        );
      })}
    </>
  );
};

export default StickyNotesLayer;
