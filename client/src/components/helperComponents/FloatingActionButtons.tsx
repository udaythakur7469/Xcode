"use client";

import React, { useEffect, useState } from "react";
import { MessageSquare, Terminal } from "lucide-react";
import FAB from "./FAB";
import StickyNotesLayer from "./StickyNotesLayer";
import { useFABSystem } from "@/hooks/useFABSystem";
import FloatingDialog from "./FloatingDialog";
import CommandBarDialogTitle from "./commandBarDialog/title/CommandBarDialogTitle";
import CommandBarDialogContent from "./commandBarDialog/content/CommandBarDialogContent";
import { useUserStore } from "@/features/userStore";
import { useAuthDialog } from "@/hooks/useAuthDialog";
import { AUTH_OVER_SHARED_CHAT_ENABLED } from "@/lib/authDialog/authDialogConfig";
import ChatTitle from "./aiChatDialog/title/ChatTitle";
import {
  ChatContainerSidebar,
  ChatContainerWindow,
} from "./aiChatDialog/ChatContainer";
import ChatShareDialogHost from "./aiChatDialog/chat/ChatShareDialogHost";
import SearchOverlays from "./aiChatDialog/search/SearchOverlays";
import { useChatSearchShortcuts } from "./aiChatDialog/search/shared/useKeyboardShortcuts";
import { useChatStore } from "@/features/chatStore";
import { useSearchParams, usePathname } from "next/navigation";
import { useContestStore } from "@/features/contestStore";

const PENDING_SHARE_KEY = "pendingShareId";

const FloatingActionButtons = () => {
  const {
    isMounted,
    aiChatVisible,
    commandBarVisible,
    positions,
    sides,
    isDragging,
    draggedButton,
    repelledButton,
    aiChatDialogOpen,
    commandBarDialogOpen,
    setAiChatPermanentlyHidden,
    setCommandBarPermanentlyHidden,
    setAiChatDialogOpen,
    setCommandBarDialogOpen,
    handleDragStart,
    handleFABClick,
  } = useFABSystem();

  const pathname = usePathname();
  const activeContest = useContestStore((s) => s.activeContest);

  // The contest workspace is a timed, focused environment — the command
  // bar shouldn't compete with whatever shortcuts the editor itself uses
  // there, same principle already applied to interview-practice routes.
  // AI chat is a separate, narrower rule: it's only hidden during a LIVE
  // *rated* contest specifically, since that's a fairness concern (help
  // while your rating is on the line), not a focus one — an unrated or
  // ended (practice) workspace has nothing at stake, so AI chat stays
  // available there. See CONTEST_SYSTEM_EXPLAINED.md §12.
  const isContestWorkspaceRoute = pathname?.includes("/contests/") && pathname?.endsWith("/workspace");
  const isLiveRatedContestWorkspace =
    isContestWorkspaceRoute && activeContest?.status === "LIVE" && activeContest?.rated;

  const showAiChatFab = aiChatVisible && !isLiveRatedContestWorkspace;
  const showCommandBarFab = commandBarVisible && !isContestWorkspaceRoute;

  const searchParams = useSearchParams();
  const shareIdFromUrl = searchParams.get("sharedChat");
  const isSharedMode = !!shareIdFromUrl;

  const [commandBarSearchQuery, setCommandBarSearchQuery] = useState("");

  // The login / signup / forgot-password / logout dialogs are rendered once
  // for the whole app by AuthDialogHost - this just asks it to open them.
  const { openLogin, openSignup, openLogout } = useAuthDialog();
  const { isUserAuthenticated } = useUserStore();
  const searchPanelOpen = useChatStore((s) => s.activePanel !== null);
  // Alt+F / Alt+G / Alt+A / Alt+C — only while the AI chat dialog is open.
  useChatSearchShortcuts(aiChatDialogOpen);
  const closeSearchPanel = useChatStore((s) => s.closeSearchPanel);

  // Closing the AI chat dialog itself must also close any open search
  // panel immediately and deterministically — not rely on the unrelated
  // resetStore() cleanup effect in ChatContainer, which only runs on a
  // 300ms delay and exists for a different reason (clearing chat state on
  // close). The search panel's own "back to chat" button only calls
  // closeSearchPanel() — it must NOT close the dialog itself, just return
  // to the chat under it.
  // The dialog is also opened/closed by paths that bypass the handler below
  // (FAB click, keyboard toggle in useFABSystem), so enforce the rule on the
  // open state itself: every time the dialog opens OR closes, no search
  // panel may be showing — the chat is always what you land on.
  useEffect(() => {
    closeSearchPanel();
  }, [aiChatDialogOpen, closeSearchPanel]);

  const handleAiChatDialogOpenChange = (open: boolean) => {
    if (!open) closeSearchPanel();
    setAiChatDialogOpen(open);
  };

  useEffect(() => {
    if (shareIdFromUrl && !aiChatDialogOpen) {
      setAiChatDialogOpen(true);
    }
  }, [shareIdFromUrl]);

  useEffect(() => {
    if (!isUserAuthenticated) return;
    const pending = sessionStorage.getItem(PENDING_SHARE_KEY);
    if (pending) {
      sessionStorage.removeItem(PENDING_SHARE_KEY);
      setAiChatDialogOpen(true);
    }
  }, [isUserAuthenticated]);

  useEffect(() => {
    if (!commandBarDialogOpen) {
      setCommandBarSearchQuery("");
    }
  }, [commandBarDialogOpen]);

  const handleCommandBarSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setCommandBarSearchQuery(query);
  };

  const handleCommandBarClear = () => {
    setCommandBarSearchQuery("");
  };

  // "Sign in to continue this chat" in a shared chat. The pending id is
  // still saved (an OAuth / magic-link sign-in leaves the page, and it's
  // what reopens the chat afterwards). Unlike the guest buttons below, the
  // chat is left open and the dialog opens ON TOP of it - so a reload with
  // both ?sharedChat= and ?auth=login in the URL brings both back. See
  // AUTH_OVER_SHARED_CHAT_ENABLED for the one-line switch back to closing
  // the chat first.
  const openLoginForSharedChat = (currentShareId: string) => {
    sessionStorage.setItem(PENDING_SHARE_KEY, currentShareId);
    closeSearchPanel();
    if (!AUTH_OVER_SHARED_CHAT_ENABLED) {
      setAiChatDialogOpen(false);
    }
    openLogin();
  };

  const openLoginDialogForGuestUsers = () => {
    closeSearchPanel();
    setAiChatDialogOpen(false);
    openLogin();
  };

  const openSignupDialogForGuestUsers = () => {
    closeSearchPanel();
    setAiChatDialogOpen(false);
    openSignup();
  };

  if (!isMounted) {
    return null;
  }

  return (
    <>
      {showAiChatFab && (
        <FAB
          icon={<MessageSquare size={24} />}
          label="AI Chat (⌘/Ctrl+Q)"
          onClick={() => handleFABClick("aiChat")}
          onClose={() => setAiChatPermanentlyHidden(true)}
          position={positions.aiChat}
          onDragStart={handleDragStart("aiChat")}
          isDragging={isDragging === "aiChat"}
          side={sides.aiChat}
          isBeingRepelled={repelledButton === "aiChat"}
        />
      )}

      {showCommandBarFab && (
        <FAB
          icon={<Terminal size={24} />}
          label="Command Bar (⌘/Ctrl+K)"
          onClick={() => handleFABClick("commandBar")}
          onClose={() => setCommandBarPermanentlyHidden(true)}
          position={positions.commandBar}
          onDragStart={handleDragStart("commandBar")}
          isDragging={isDragging === "commandBar"}
          side={sides.commandBar}
          isBeingRepelled={repelledButton === "commandBar"}
        />
      )}

      <FloatingDialog
        open={aiChatDialogOpen}
        onOpenChange={setAiChatDialogOpen}
        title={<ChatTitle />}
        dialogType="AIChat"
        defaultSize={{ width: 700, height: 500 }}
        enableReset={true}
        enableMaximize={true}
        enableSidebar={isUserAuthenticated || isSharedMode}
        forceSidebarClosed={isSharedMode}
        sidebarContent={
          <ChatContainerSidebar
            isDialogOpen={aiChatDialogOpen}
            setDialogOpen={setAiChatDialogOpen}
            onOpenLoginForSharedChat={openLoginForSharedChat}
          />
        }
        overlayContent={(controls) => (
          <SearchOverlays dialogControls={controls} />
        )}
        overlayVisible={searchPanelOpen}
      >
        <ChatContainerWindow
          key={aiChatDialogOpen ? "open" : "closed"}
          onOpenLogin={openLoginDialogForGuestUsers}
          onOpenSignup={openSignupDialogForGuestUsers}
          onOpenLoginForSharedChat={openLoginForSharedChat}
        />
      </FloatingDialog>

      {/* Opens on top of the AI chat from the sidebar's share icon. Rendered
          here (not inside the sidebar) so it is mounted whenever the chat is,
          which is what lets a reload bring it back. */}
      <ChatShareDialogHost />

      <FloatingDialog
        open={commandBarDialogOpen}
        onOpenChange={setCommandBarDialogOpen}
        title={
          <CommandBarDialogTitle
            commandBarSearchQuery={commandBarSearchQuery}
            handleCommandBarSearch={handleCommandBarSearch}
            handleCommandBarClear={handleCommandBarClear}
          />
        }
        dialogType="CommandBar"
        defaultSize={{ width: 600, height: 400 }}
        enableReset={true}
        enableMaximize={false}
      >
        <CommandBarDialogContent
          onClose={() => setCommandBarDialogOpen(false)}
          onOpenLogin={() => openLogin()}
          onOpenSignup={() => openSignup()}
          onOpenLogout={() => openLogout()}
          onOpenAIChat={() => setAiChatDialogOpen(true)}
          searchQuery={commandBarSearchQuery}
        />
      </FloatingDialog>

      <StickyNotesLayer />
    </>
  );
};

export default FloatingActionButtons;
