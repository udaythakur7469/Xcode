"use client";

import { useCallback } from "react";
import { useUrlDialogStore } from "@/features/urlDialogStore";
import { useUrlDialog } from "@/hooks/useUrlDialog";

/**
 * Open / closed state of the chat share dialog, kept in the URL
 * (?chatShare=<chatId>) so a reload brings it back. It opens on top of the AI
 * chat, so it only comes back together with it (and for a signed-in user).
 *
 * The link is saved with it: creating a share on the server makes a NEW
 * shared chat every time, so after a reload the dialog shows the link it
 * already had instead of creating another one.
 */
export const useChatShareDialog = () => {
  const { open, close } = useUrlDialog();
  const entry = useUrlDialogStore((state) => state.active.chatShare);

  const openChatShare = useCallback(
    (chatId: string, shareUrl: string | null = null) =>
      open(
        "chatShare",
        chatId,
        shareUrl ? { data: { shareUrl } } : {},
      ),
    [open],
  );

  const updateChatShareUrl = useCallback(
    (chatId: string, shareUrl: string) => {
      if (useUrlDialogStore.getState().active.chatShare?.value !== chatId) {
        return;
      }
      openChatShare(chatId, shareUrl);
    },
    [openChatShare],
  );

  const closeChatShareForChat = useCallback(
    (chatId: string) => {
      if (useUrlDialogStore.getState().active.chatShare?.value === chatId) {
        close("chatShare");
      }
    },
    [close],
  );

  const closeChatShare = useCallback(() => close("chatShare"), [close]);

  return {
    isChatShareOpen: entry !== undefined,
    chatShareChatId: entry?.value ?? null,
    chatShareUrl: entry?.data.shareUrl ?? null,
    openChatShare,
    updateChatShareUrl,
    closeChatShareForChat,
    closeChatShare,
  };
};
