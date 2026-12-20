"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  LoaderCircle,
  MessageCirclePlus,
  MoreVertical,
  Pencil,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import type { ChatListItem } from "@/features/chatStore";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { ChatSidebarSkeleton } from "./ChatSidebarSkeleton";

type ChatSidebarProps = {
  chats?: ChatListItem[];
  activeChatId: string | null;
  onSelectChat: (chatId: string) => void;
  onNewChat: () => void;
  isLoading?: boolean;
  onDeleteChat: (chatId: string) => void;
  onShareChat: (chatId: string) => void;
  onRenameChat: (chatId: string, title: string) => Promise<void>;
  onLoadMoreChats: () => Promise<void>;
  hasMoreChats: boolean;
  isLoadingMoreChats: boolean;
  chatListPageError: string | null;
  isSharingChat: boolean;
  gettingChatsError: string | null;
};

const ChatSidebar: React.FC<ChatSidebarProps> = ({
  chats,
  activeChatId,
  onSelectChat,
  onNewChat,
  isLoading = false,
  onDeleteChat,
  onShareChat,
  onRenameChat,
  onLoadMoreChats,
  hasMoreChats,
  isLoadingMoreChats,
  chatListPageError,
  isSharingChat = false,
  gettingChatsError,
}) => {
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [savingChatId, setSavingChatId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);

  const handleLoadMore = useCallback(() => {
    void onLoadMoreChats().catch((error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to load more chats",
      );
    });
  }, [onLoadMoreChats]);

  useEffect(() => {
    const root = listRef.current;
    const sentinel = loadMoreSentinelRef.current;
    if (
      !root ||
      !sentinel ||
      !hasMoreChats ||
      isLoading ||
      isLoadingMoreChats ||
      chatListPageError
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) handleLoadMore();
      },
      { root, rootMargin: "96px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [
    chats?.length,
    chatListPageError,
    handleLoadMore,
    hasMoreChats,
    isLoading,
    isLoadingMoreChats,
  ]);

  const startRenaming = (chat: ChatListItem) => {
    setEditingChatId(chat.id);
    setTitleDraft(chat.title || "");
  };

  const cancelRenaming = () => {
    setEditingChatId(null);
    setTitleDraft("");
  };

  const saveRename = async (chatId: string) => {
    const title = titleDraft.trim();
    if (!title || savingChatId) return;

    setSavingChatId(chatId);
    try {
      await onRenameChat(chatId, title);
      setEditingChatId(null);
      setTitleDraft("");
      toast.success("Chat renamed");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to rename chat",
      );
    } finally {
      setSavingChatId(null);
    }
  };

  return (
    <div className="h-full w-full flex flex-col">
      <div
        className="flex flex-row items-center justify-center gap-x-3 text-lg border rounded-2xl p-2 my-2 mx-10 bg-green-600 cursor-pointer select-none"
        onClick={() => {
          cancelRenaming();
          onNewChat();
        }}
      >
        <MessageCirclePlus />
        New Chat
      </div>
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto px-2"
        style={{ overscrollBehavior: "contain" }}
      >
        {gettingChatsError ? (
          <div className="flex h-full justify-center items-center break-words text-red-500 text-sm">
            {gettingChatsError}
          </div>
        ) : isLoading ? (
          <ChatSidebarSkeleton />
        ) : chats?.length === 0 ? (
          <div className="p-4 text-center text-gray-400 text-sm">
            No chats yet
          </div>
        ) : (
          <>
            {chats?.map((chat) => {
            const isEditing = editingChatId === chat.id;
            const isSaving = savingChatId === chat.id;

            return (
              <div
                key={chat.id}
                onClick={() => {
                  if (editingChatId && editingChatId !== chat.id) {
                    cancelRenaming();
                  }
                  onSelectChat(chat.id);
                }}
                className={`
                  group p-2 my-2 rounded-lg cursor-pointer text-sm
                  transition-colors border flex flex-row items-center gap-1
                  ${
                    activeChatId === chat.id
                      ? "bg-green-600"
                      : "hover:bg-zinc-600"
                  }
                `}
              >
                {isEditing ? (
                  <div
                    className="flex min-w-0 flex-1 items-center gap-1"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <input
                      autoFocus
                      aria-label="Rename chat"
                      maxLength={100}
                      value={titleDraft}
                      disabled={isSaving}
                      onChange={(event) => setTitleDraft(event.target.value)}
                      onKeyDown={(event) => {
                        event.stopPropagation();
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void saveRename(chat.id);
                        } else if (event.key === "Escape") {
                          event.preventDefault();
                          cancelRenaming();
                        }
                      }}
                      className="min-w-0 flex-1 rounded bg-zinc-900/70 px-1.5 py-1 text-sm text-white outline-none ring-1 ring-white/30 focus:ring-green-400"
                    />
                    <button
                      type="button"
                      aria-label="Save chat title"
                      title="Save"
                      disabled={!titleDraft.trim() || isSaving}
                      onClick={(event) => {
                        event.stopPropagation();
                        void saveRename(chat.id);
                      }}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded hover:bg-white/10 disabled:opacity-40"
                    >
                      {isSaving ? (
                        <LoaderCircle size={15} className="animate-spin" />
                      ) : (
                        <Check size={15} />
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label="Cancel chat rename"
                      title="Cancel"
                      disabled={isSaving}
                      onClick={(event) => {
                        event.stopPropagation();
                        cancelRenaming();
                      }}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded hover:bg-white/10 disabled:opacity-40"
                    >
                      <X size={15} />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 flex-1 truncate" title={chat.title}>
                      {chat.title || "New Chat"}
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Actions for ${chat.title || "New Chat"}`}
                          title="Chat actions"
                          onClick={(event) => event.stopPropagation()}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded opacity-70 transition-opacity hover:bg-white/10 hover:opacity-100 focus-visible:opacity-100"
                        >
                          <MoreVertical size={17} />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="min-w-36 border-zinc-700 bg-zinc-900 text-white"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <DropdownMenuItem
                          onSelect={() => startRenaming(chat)}
                          className="cursor-pointer focus:bg-zinc-700"
                        >
                          <Pencil size={15} />
                          Rename
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={isSharingChat}
                          onSelect={() => onShareChat(chat.id)}
                          className="cursor-pointer focus:bg-zinc-700"
                        >
                          {isSharingChat ? (
                            <LoaderCircle size={15} className="animate-spin" />
                          ) : (
                            <Share2 size={15} />
                          )}
                          Share
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="bg-zinc-700" />
                        <DropdownMenuItem
                          onSelect={() => onDeleteChat(chat.id)}
                          className="cursor-pointer text-red-400 focus:bg-red-950 focus:text-red-300"
                        >
                          <Trash2 size={15} />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </>
                )}
              </div>
            );
            })}
            {hasMoreChats && (
              <div
                ref={loadMoreSentinelRef}
                className="flex min-h-10 items-center justify-center gap-2 py-2 text-xs text-zinc-400"
                aria-live="polite"
              >
                {isLoadingMoreChats ? (
                  <>
                    <LoaderCircle size={14} className="animate-spin" />
                    Loading more chats...
                  </>
                ) : chatListPageError ? (
                  <>
                    <span>{chatListPageError}</span>
                    <button
                      type="button"
                      onClick={handleLoadMore}
                      className="underline underline-offset-2 hover:text-white"
                    >
                      Retry
                    </button>
                  </>
                ) : null}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ChatSidebar;
