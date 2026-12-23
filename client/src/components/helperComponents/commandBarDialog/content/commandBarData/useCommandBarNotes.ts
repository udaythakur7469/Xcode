import { useEffect, useMemo } from "react";
import { StickyNote as StickyNoteIcon } from "lucide-react";
import { toast } from "sonner";
import { useUserStore } from "@/features/userStore";
import { useStickyNoteStore } from "@/features/stickyNotesStore";
import type { StickyNote } from "@/types/stickyNotes";
import type { CommandBarEntry } from "./commandBarTypes";

const MAX_RECENT = 3;
const MAX_RESULTS = 5;
const MAX_OPEN_NOTES = 10;

const editedAt = (note: StickyNote) =>
  note.lastModified ?? (Date.parse(note.updatedAt ?? "") || 0);

export function useCommandBarNotes(
  searchQuery: string,
  onNavigate: () => void,
) {
  const { isUserAuthenticated } = useUserStore();
  const { notes, isInitialized, initializeStore, openNote, openNoteIds } =
    useStickyNoteStore();

  // Refresh when the bar opens, unless a note is open and may be mid-edit
  useEffect(() => {
    if (
      isUserAuthenticated &&
      useStickyNoteStore.getState().openNoteIds.length === 0
    ) {
      initializeStore(true);
    }
  }, [isUserAuthenticated, initializeStore]);

  const query = searchQuery.trim().toLowerCase();

  const items = useMemo(() => {
    if (!isUserAuthenticated) return [];

    return notes
      .filter((note) =>
        `${note.title ?? ""} ${note.content}`.toLowerCase().includes(query),
      )
      .sort((a, b) => editedAt(b) - editedAt(a))
      .slice(0, query ? MAX_RESULTS : MAX_RECENT)
      .map(
        (note): CommandBarEntry => ({
          id: `note-${note.id}`,
          title: note.title || "Untitled Note",
          subtitle: note.content.slice(0, 80) || "Empty note",
          icon: StickyNoteIcon,
          kind: "note",
          onSelect: () => {
            if (
              openNoteIds.length >= MAX_OPEN_NOTES &&
              !openNoteIds.includes(note.id)
            ) {
              toast.error(
                "You can only have 10 notes open at once. Please close one first.",
              );
              return;
            }
            openNote(note.id);
            onNavigate();
          },
        }),
      );
  }, [isUserAuthenticated, notes, query, openNote, openNoteIds, onNavigate]);

  return { items, isLoading: isUserAuthenticated && !isInitialized };
}
