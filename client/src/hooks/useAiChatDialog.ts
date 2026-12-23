"use client";

import { useCallback } from "react";
import { useUrlDialogStore } from "@/features/urlDialogStore";
import { useUrlDialog } from "@/hooks/useUrlDialog";
import { AI_CHAT_PARAM_VALUE } from "@/lib/urlDialog/urlDialogTypes";

/**
 * Open / closed state of the AI chat floating dialog, kept in the URL
 * (?aiChat=open) so a reload brings it back. useFABSystem builds its
 * aiChatDialogOpen on this, so the FAB click, Ctrl/Cmd+Q, the command bar and
 * the shared-chat link all go through the same place.
 *
 * Closing the chat also closes the chat share dialog that sits on top of it.
 */
export const useAiChatDialog = () => {
  const { open, close } = useUrlDialog();
  const isAiChatOpen = useUrlDialogStore(
    (state) => state.active.aiChat !== undefined,
  );

  const openAiChat = useCallback(
    () => open("aiChat", AI_CHAT_PARAM_VALUE),
    [open],
  );

  const closeAiChat = useCallback(() => close("aiChat"), [close]);

  // Same shape as a useState setter, for FloatingDialog's onOpenChange.
  // Asking for the state it already has does nothing, so Esc or a second
  // Ctrl+Q can't restart the dialog's session note.
  const setAiChatOpen = useCallback(
    (shouldOpen: boolean) => {
      const isOpen = useUrlDialogStore.getState().active.aiChat !== undefined;
      if (shouldOpen === isOpen) return;

      if (shouldOpen) openAiChat();
      else closeAiChat();
    },
    [openAiChat, closeAiChat],
  );

  return { isAiChatOpen, openAiChat, closeAiChat, setAiChatOpen };
};
