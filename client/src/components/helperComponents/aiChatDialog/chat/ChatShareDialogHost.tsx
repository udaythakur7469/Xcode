"use client";

import React from "react";
import ChatShareDialog from "./ChatShareDialog";
import { useChatShareDialog } from "@/hooks/useChatShareDialog";
import { useRetainedValue } from "@/hooks/useRetainedValue";

// The only place the chat share dialog is rendered. It used to be rendered by
// ChatContainerSidebar with its own open/closed state; now the sidebar just
// calls openChatShare() and this shows the dialog while ?chatShare= is active.
//
// Always mounted (never conditionally rendered) so the close animation still
// plays, which is also why the link and chat id are retained past the moment
// they leave the store.
const ChatShareDialogHost: React.FC = () => {
  const { isChatShareOpen, chatShareChatId, chatShareUrl, closeChatShare } =
    useChatShareDialog();

  const chatId = useRetainedValue(chatShareChatId);
  const shareUrl = useRetainedValue(chatShareUrl);

  return (
    <ChatShareDialog
      isOpen={isChatShareOpen}
      onClose={closeChatShare}
      shareUrl={shareUrl}
      chatId={chatId}
    />
  );
};

export default ChatShareDialogHost;
