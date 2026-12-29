"use client";

import { rise } from "./animations";
import { motion } from "framer-motion";
import React, { useCallback, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { useChatStore, selectVisibleMessages } from "@/features/chatStore";
import ChatBubble from "./ChatBubble";
import { ChatMessageListSkeleton } from "./ChatMessageListSkeleton";
import { chatToast } from "./chatToast";

const INITIAL_MESSAGE_COUNT = 10;
const OLDER_MESSAGE_BATCH_SIZE = 20;
const BOTTOM_SCROLL_THRESHOLD = 80;

type ChatMessageListProps = {
  activeChatId: string | null;
  isLoading: boolean;
  error: string | null;
};

const ChatMessageList: React.FC<ChatMessageListProps> = ({
  activeChatId,
  isLoading,
  error,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isInitialLoad = useRef(true);
  const wasAtBottom = useRef(true);
  const pendingPrepend = useRef<{
    chatId: string;
    scrollHeight: number;
    scrollTop: number;
  } | null>(null);
  const isPrepending = useRef(false);
  const [visibleMessageCount, setVisibleMessageCount] = useState(
    INITIAL_MESSAGE_COUNT,
  );
  const [isAtBottom, setIsAtBottom] = useState(true);

  // Subscribe to the flat visible message list derived from activePath + nodeMap
  const messages = useChatStore(selectVisibleMessages);
  const isActivePathGenerating = useChatStore((s) => s.isActivePathGenerating);
  const createRegenerateBranch = useChatStore((s) => s.createRegenerateBranch);
  const createEditBranch = useChatStore((s) => s.createEditBranch);
  const retrySend = useChatStore((s) => s.retrySend);
  const isArchived = useChatStore((s) =>
    s.activeChatId ? s.archivedById[s.activeChatId] === true : false,
  );

  const revealTarget = useChatStore((s) => s.revealTarget);
  const clearRevealTarget = useChatStore((s) => s.clearRevealTarget);

  // True while a search result is being revealed in this chat. While true,
  // every "snap / scroll to bottom" behaviour below stands down so it can't
  // fight the scroll-to-message logic.
  const isRevealPending = useCallback(() => {
    const t = useChatStore.getState().revealTarget;
    return !!t && t.chatId === activeChatId;
  }, [activeChatId]);

  // Reset initial-load flag whenever the active chat changes
  useLayoutEffect(() => {
    isInitialLoad.current = true;
    wasAtBottom.current = true;
    pendingPrepend.current = null;
    isPrepending.current = false;
    setVisibleMessageCount(INITIAL_MESSAGE_COUNT);
    setIsAtBottom(true);
  }, [activeChatId]);

  // Keep the latest message in view on initial load. If rendered content
  // changes its height just after mounting, keep the initial position aligned
  // unless the user has already started scrolling through history.
  useLayoutEffect(() => {
    if (isLoading || messages.length === 0) return;
    const container = containerRef.current;
    if (!container) return;

    if (isInitialLoad.current) {
      isInitialLoad.current = false;

      // Opened via search result → the reveal effect below positions the
      // scroll on the target message; don't snap to the bottom.
      if (isRevealPending()) return;

      container.scrollTop = container.scrollHeight;
      wasAtBottom.current = true;
      setIsAtBottom(true);

      let userTookOver = false;
      const stopFollowing = () => {
        userTookOver = true;
        observer.disconnect();
      };
      const observer = new MutationObserver(() => {
        if (!userTookOver && !isRevealPending()) {
          container.scrollTop = container.scrollHeight;
        }
      });

      observer.observe(container, { childList: true, subtree: true });
      container.addEventListener("wheel", stopFollowing, { passive: true });
      container.addEventListener("touchstart", stopFollowing, {
        passive: true,
      });
      container.addEventListener("pointerdown", stopFollowing);
      const timeout = setTimeout(() => observer.disconnect(), 500);

      return () => {
        clearTimeout(timeout);
        observer.disconnect();
        container.removeEventListener("wheel", stopFollowing);
        container.removeEventListener("touchstart", stopFollowing);
        container.removeEventListener("pointerdown", stopFollowing);
      };
    }

    const prepend = pendingPrepend.current;
    if (prepend?.chatId === activeChatId) {
      container.scrollTop =
        prepend.scrollTop + container.scrollHeight - prepend.scrollHeight;
      pendingPrepend.current = null;
      isPrepending.current = false;
      return;
    }

    if (prepend) {
      pendingPrepend.current = null;
      isPrepending.current = false;
    }

    // Streaming updates should only follow the latest message if the user was
    // already at the bottom. Otherwise preserve their place in older history.
    if (isRevealPending()) return;
    if (wasAtBottom.current) {
      container.scrollTop = container.scrollHeight;
      setIsAtBottom(true);
    }
  }, [activeChatId, isLoading, isRevealPending, messages]);

  useLayoutEffect(() => {
    const prepend = pendingPrepend.current;
    const container = containerRef.current;
    if (!prepend || !container || prepend.chatId !== activeChatId) return;

    container.scrollTop =
      prepend.scrollTop + container.scrollHeight - prepend.scrollHeight;
    pendingPrepend.current = null;
    isPrepending.current = false;
  }, [activeChatId, visibleMessageCount]);

  const visibleMessages = messages.slice(
    Math.max(0, messages.length - visibleMessageCount),
  );
  const hasOlderMessages = visibleMessages.length < messages.length;

  const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const container = event.currentTarget;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const atBottom = distanceFromBottom <= BOTTOM_SCROLL_THRESHOLD;
    wasAtBottom.current = atBottom;
    setIsAtBottom(atBottom);

    if (
      container.scrollTop <= 48 &&
      hasOlderMessages &&
      !isPrepending.current
    ) {
      isPrepending.current = true;
      pendingPrepend.current = {
        chatId: activeChatId ?? "",
        scrollHeight: container.scrollHeight,
        scrollTop: container.scrollTop,
      };
      setVisibleMessageCount((count) =>
        Math.min(count + OLDER_MESSAGE_BATCH_SIZE, messages.length),
      );
    }
  };

  const scrollToLatest = () => {
    const container = containerRef.current;
    if (!container) return;

    container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    wasAtBottom.current = true;
    setIsAtBottom(true);
  };

  // ── Reveal a message chosen from Text Search / Node Search ───────────────
  // Scrolls the target bubble to the vertical centre of the list and flashes
  // it. Layout can still shift for a moment after first paint (markdown, code
  // blocks), so we re-centre on DOM mutations for a short window — but stop
  // the instant the user scrolls/touches, so we never fight them.
  useLayoutEffect(() => {
    if (!revealTarget || revealTarget.chatId !== activeChatId) return;

    const messageIndex = messages.findIndex(
      (message) => message.id === revealTarget.messageId,
    );
    if (messageIndex === -1) return;

    const messagesNeeded = messages.length - messageIndex;
    if (messagesNeeded > visibleMessageCount) {
      setVisibleMessageCount(messagesNeeded);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const selector = `[data-message-id="${CSS.escape(revealTarget.messageId)}"]`;
    const target = container.querySelector<HTMLElement>(selector);
    if (!target) return; // path not rebuilt yet — effect re-runs when messages change

    const centre = () => {
      const c = container.getBoundingClientRect();
      const t = target.getBoundingClientRect();
      const delta = t.top - c.top - (c.height / 2 - t.height / 2);
      // Very tall message: align its top a little below the container top
      // instead of centring (centring would cut off the beginning).
      const tooTall = t.height > c.height * 0.8;
      container.scrollTop += tooTall ? t.top - c.top - 16 : delta;
    };
    centre();

    // Highlight ONLY the bubble's own border — `target` is the full-width
    // row wrapper, so animating it would light up the whole horizontal strip.
    const bubble =
      target.querySelector<HTMLElement>("[data-message-bubble]") ?? target;
    bubble.animate(
      [
        { boxShadow: "0 0 0 0 rgba(34,197,94,0)" },
        { boxShadow: "0 0 0 2px rgba(34,197,94,.9)", offset: 0.2 },
        { boxShadow: "0 0 0 2px rgba(34,197,94,.9)", offset: 0.65 },
        { boxShadow: "0 0 0 0 rgba(34,197,94,0)" },
      ],
      { duration: 1800, easing: "ease-out" },
    );

    let userTookOver = false;
    const stop = () => {
      userTookOver = true;
      observer.disconnect();
    };
    const observer = new MutationObserver(() => {
      if (!userTookOver) centre();
    });
    observer.observe(container, { childList: true, subtree: true });
    container.addEventListener("wheel", stop, { passive: true, once: true });
    container.addEventListener("touchstart", stop, {
      passive: true,
      once: true,
    });
    container.addEventListener("mousedown", stop, { once: true });

    const settle = setTimeout(() => {
      observer.disconnect();
      clearRevealTarget(revealTarget.nonce);
    }, 700);

    return () => {
      clearTimeout(settle);
      observer.disconnect();
      container.removeEventListener("wheel", stop);
      container.removeEventListener("touchstart", stop);
      container.removeEventListener("mousedown", stop);
    };
  }, [
    revealTarget,
    activeChatId,
    messages,
    visibleMessageCount,
    isLoading,
    clearRevealTarget,
  ]);

  if (error) {
    return (
      <div className="flex h-full items-center justify-center p-4 text-sm text-red-400">
        {error}
      </div>
    );
  }

  if (isLoading) {
    return <ChatMessageListSkeleton />;
  }

  if (!activeChatId || messages.length === 0) {
    return (
      <motion.div
        {...rise}
        key={activeChatId}
        className="flex h-full flex-col items-center justify-center px-6 text-center text-sm text-zinc-400"
      >
        <b className="mb-1 text-xl font-semibold text-white">Nova AI</b>
        {activeChatId
          ? "Start the conversation by sending a message"
          : "Select a chat or create a new one"}
      </motion.div>
    );
  }

  const showError = (error: unknown) =>
    chatToast.error(
      error instanceof Error ? error.message : "Something went wrong",
    );

  const handleRegenerate = (userMessageId: string) => {
    if (!activeChatId) return;
    createRegenerateBranch(activeChatId, userMessageId).catch(showError);
  };

  const handleEditSave = (userMessageId: string, newText: string) => {
    if (!activeChatId) return;
    createEditBranch(activeChatId, userMessageId, newText).catch(showError);
  };

  const handleRetry = (messageId: string) => {
    retrySend(activeChatId, messageId).catch(showError);
  };

  return (
    <div className="relative h-full">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto px-6 pb-2 pt-6"
        style={{ overscrollBehavior: "contain" }}
      >
        <motion.div
          {...rise}
          key={activeChatId}
          className="mx-auto max-w-[760px]"
        >
          {hasOlderMessages && (
            <div className="pb-2 text-center text-[11px] text-zinc-500">
              Scroll up to load older messages
            </div>
          )}
          {visibleMessages.map((msg, index) => (
            <ChatBubble
              key={msg.clientKey ?? msg.id}
              message={msg}
              isLast={index === visibleMessages.length - 1}
              isActivePathGenerating={isActivePathGenerating || isArchived}
              onRegenerate={handleRegenerate}
              onEditSave={handleEditSave}
              onRetry={handleRetry}
              chatId={activeChatId}
            />
          ))}
        </motion.div>
      </div>
      {!isAtBottom && (
        <motion.button
          {...rise}
          type="button"
          onClick={scrollToLatest}
          aria-label="Scroll to latest message"
          title="Scroll to latest message"
          className="absolute bottom-4 right-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-zinc-600 bg-zinc-800 text-zinc-100 shadow-lg transition-colors hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500"
        >
          <ArrowDown size={18} />
        </motion.button>
      )}
    </div>
  );
};

export default ChatMessageList;
