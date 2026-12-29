"use client";

import { Spinner } from "@/components/helperComponents/aiChatDialog/motionPrimitives";
import { pop, press } from "../chat/animations";
import { AnimatePresence, motion } from "framer-motion";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Check,
  ChevronLeft,
  Download,
  Link2,
  Pin,
  PinOff,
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
import { chatToast } from "../chat/chatToast";
import { useChatStore } from "@/features/chatStore";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import SharedLinksDialog from "./SharedLinksDialog";
import { ChatSidebarSkeleton } from "./ChatSidebarSkeleton";

type ChatSidebarProps = {
  chats?: ChatListItem[];
  activeChatId: string | null;
  onSelectChat: (chatId: string) => void;
  onNewChat: () => void;
  isLoading?: boolean;
  onDeleteChat: (chatId: string) => void;
  onArchiveChat: (chat: ChatListItem, archived: boolean) => void;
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
  onArchiveChat,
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
  const [chatToDelete, setChatToDelete] = useState<ChatListItem | null>(null);
  const highlightChatId = useChatStore((s) => s.highlightChatId);
  const [showArchived, setShowArchived] = useState(false);
  const [showShares, setShowShares] = useState(false);
  const archivedChats = useChatStore((s) => s.archivedChats);
  const archivedCount = useChatStore((s) => s.archivedCount);
  const archivedCursor = useChatStore((s) => s.archivedCursor);
  const getArchivedChats = useChatStore((s) => s.getArchivedChats);
  const setChatPinned = useChatStore((s) => s.setChatPinned);
  const exportChat = useChatStore((s) => s.exportChat);
  const listRef = useRef<HTMLDivElement>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);

  const handleLoadMore = useCallback(() => {
    void onLoadMoreChats().catch((error) => {
      chatToast.error(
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
      chatToast.success("Chat renamed");
    } catch (error) {
      chatToast.error(
        error instanceof Error ? error.message : "Failed to rename chat",
      );
    } finally {
      setSavingChatId(null);
    }
  };

  const showError = (error: unknown) =>
    chatToast.error(
      error instanceof Error ? error.message : "Something went wrong",
    );

  const togglePin = (chat: ChatListItem) =>
    setChatPinned(chat.id, !chat.pinned)
      .then(() =>
        chatToast.success(chat.pinned ? "Chat unpinned" : "Chat pinned"),
      )
      .catch(showError);

  const toggleArchivedView = () => {
    cancelRenaming();
    if (!showArchived) getArchivedChats().catch(showError);
    setShowArchived(!showArchived);
  };

  const visible = showArchived ? archivedChats : (chats ?? []);
  const pinned = showArchived ? [] : visible.filter((c) => c.pinned);
  const others = showArchived ? visible : visible.filter((c) => !c.pinned);
  // One flat list, so a row keeps its identity when it moves between groups
  const entries: Array<ChatListItem | string> = [
    ...(pinned.length ? ["Pinned", ...pinned] : []),
    ...(others.length ? [showArchived ? "Archived" : "Chats", ...others] : []),
  ];

  // AnimatePresence collapses the row as it leaves the list
  const confirmDelete = () => {
    if (!chatToDelete) return;
    onDeleteChat(chatToDelete.id);
    setChatToDelete(null);
  };

  return (
    <div className="flex h-full w-full min-w-0 flex-col gap-3 bg-[#19191b] p-3">
      <motion.button
        whileTap={press}
        type="button"
        className="flex shrink-0 select-none items-center justify-center gap-2 rounded-xl bg-[var(--brand-dim)] p-2.5 text-sm font-medium text-white shadow-[0_4px_16px_rgba(22,163,74,0.25)] transition hover:brightness-110"
        onClick={() => {
          cancelRenaming();
          setShowArchived(false);
          onNewChat();
        }}
      >
        <MessageCirclePlus size={17} />
        New Chat
      </motion.button>
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto overflow-x-hidden"
        style={{ overscrollBehavior: "contain" }}
      >
        {gettingChatsError ? (
          <div className="flex h-full justify-center items-center break-words text-red-500 text-sm">
            {gettingChatsError}
          </div>
        ) : isLoading ? (
          <ChatSidebarSkeleton />
        ) : entries.length === 0 ? (
          <div className="p-4 text-center text-gray-400 text-sm">
            {showArchived ? "No archived chats" : "No chats yet"}
          </div>
        ) : (
          <>
            <AnimatePresence initial={false}>
              {entries.map((chat) => {
                if (typeof chat === "string") {
                  return (
                    <div
                      key={`group-${chat}`}
                      className="flex items-center gap-1.5 px-2.5 pb-1.5 pt-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
                    >
                      {chat === "Pinned" && <Pin size={11} />}
                      {chat}
                    </div>
                  );
                }
                const isEditing = editingChatId === chat.id;
                const isSaving = savingChatId === chat.id;

                return (
                  <motion.div
                    key={chat.clientKey ?? chat.id}
                    initial={
                      highlightChatId === chat.id
                        ? { opacity: 0, x: -24, height: 0 }
                        : false
                    }
                    animate={{
                      opacity: 1,
                      x: 0,
                      height: "auto",
                      boxShadow:
                        highlightChatId === chat.id
                          ? "inset 0 0 0 1px rgba(34,197,94,1)"
                          : "inset 0 0 0 1px rgba(34,197,94,0)",
                    }}
                    exit={{
                      opacity: 0,
                      x: -40,
                      height: 0,
                      minHeight: 0,
                      marginBottom: 0,
                    }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    onClick={() => {
                      if (editingChatId && editingChatId !== chat.id) {
                        cancelRenaming();
                      }
                      onSelectChat(chat.id);
                    }}
                    className={`group mb-1 flex min-h-10 cursor-pointer flex-row items-center gap-1 rounded-[10px] border-l-[3px] text-sm text-white transition-colors ${
                      activeChatId === chat.id
                        ? "border-[var(--brand)] bg-[var(--brand-muted)]"
                        : "border-transparent hover:bg-[#2b2b2e]"
                    } overflow-hidden`}
                  >
                    {isEditing ? (
                      <div
                        className="flex min-w-0 flex-1 items-center gap-0.5 pl-1.5 pr-1"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <input
                          autoFocus
                          aria-label="Rename chat"
                          maxLength={100}
                          value={titleDraft}
                          disabled={isSaving}
                          onChange={(event) =>
                            setTitleDraft(event.target.value)
                          }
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
                          className="nova-rename min-w-0 flex-1 rounded-md border border-[var(--brand)] bg-transparent px-2 py-1 text-[13px] text-white"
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
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--brand-dim)] hover:brightness-110 disabled:opacity-40"
                        >
                          {isSaving ? (
                            <Spinner>
                              <LoaderCircle size={15} />
                            </Spinner>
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
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-zinc-700 hover:brightness-110 disabled:opacity-40"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="min-w-0 flex-1 truncate px-2.5 py-2 text-left"
                          title={chat.title}
                        >
                          {chat.title || "New Chat"}
                        </button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={`Actions for ${chat.title || "New Chat"}`}
                              title="Chat actions"
                              onClick={(event) => event.stopPropagation()}
                              className="mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md opacity-0 transition-opacity hover:bg-white/10 focus-visible:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100"
                            >
                              <MoreVertical size={17} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            asChild
                            align="end"
                            className="!animate-none z-[10000] min-w-36 rounded-xl border-zinc-700 bg-[#18181b] p-1.5 text-white"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <motion.div {...pop}>
                              {!showArchived && (
                                <DropdownMenuItem
                                  onSelect={() => togglePin(chat)}
                                  className="cursor-pointer focus:bg-zinc-700"
                                >
                                  {chat.pinned ? (
                                    <PinOff size={15} />
                                  ) : (
                                    <Pin size={15} />
                                  )}
                                  {chat.pinned ? "Unpin" : "Pin"}
                                </DropdownMenuItem>
                              )}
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
                                  <Spinner>
                                    <LoaderCircle size={15} />
                                  </Spinner>
                                ) : (
                                  <Share2 size={15} />
                                )}
                                Share
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() =>
                                  exportChat(
                                    chat.id,
                                    chat.title || "New Chat",
                                  ).catch(showError)
                                }
                                className="cursor-pointer focus:bg-zinc-700"
                              >
                                <Download size={15} />
                                Export as Markdown
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() =>
                                  onArchiveChat(chat, !showArchived)
                                }
                                className="cursor-pointer focus:bg-zinc-700"
                              >
                                {showArchived ? (
                                  <ArchiveRestore size={15} />
                                ) : (
                                  <Archive size={15} />
                                )}
                                {showArchived ? "Unarchive" : "Archive"}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator className="bg-zinc-700" />
                              <DropdownMenuItem
                                onSelect={() => setChatToDelete(chat)}
                                className="cursor-pointer text-red-400 focus:bg-red-950 focus:text-red-300"
                              >
                                <Trash2 size={15} />
                                Delete
                              </DropdownMenuItem>
                            </motion.div>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>
            {showArchived && archivedCursor && (
              <button
                type="button"
                onClick={() => getArchivedChats(true).catch(showError)}
                className="w-full py-2 text-xs text-zinc-400 underline hover:text-white"
              >
                Load more
              </button>
            )}
            {!showArchived && hasMoreChats && (
              <div
                ref={loadMoreSentinelRef}
                className="flex min-h-10 items-center justify-center gap-2 py-2 text-xs text-zinc-400"
                aria-live="polite"
              >
                {isLoadingMoreChats ? (
                  <>
                    <Spinner>
                      <LoaderCircle size={14} />
                    </Spinner>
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

      <div className="flex shrink-0 flex-col text-[13px] text-zinc-400">
        <button
          type="button"
          onClick={() => setShowShares(true)}
          className="flex items-center gap-2 border-t border-zinc-700 px-2.5 py-2 hover:text-white"
        >
          <Link2 size={14} />
          Shared links
        </button>
        <button
          type="button"
          onClick={toggleArchivedView}
          className="flex items-center gap-2 border-t border-zinc-700 px-2.5 py-2 hover:text-white"
        >
          {showArchived ? <ChevronLeft size={14} /> : <Archive size={14} />}
          {showArchived ? "Back to chats" : "Archived"}
          {!showArchived && <span className="ml-auto">{archivedCount}</span>}
        </button>
      </div>
      {showShares && <SharedLinksDialog onClose={() => setShowShares(false)} />}

      <AlertDialog
        open={chatToDelete !== null}
        onOpenChange={(open) => !open && setChatToDelete(null)}
      >
        <AlertDialogContent
          asChild
          className="!animate-none z-[10001] max-w-[340px] rounded-2xl border-zinc-700 bg-[#202023] p-5 text-white"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, x: "-50%", y: "-50%" }}
            animate={{ opacity: 1, scale: 1, x: "-50%", y: "-50%" }}
            transition={{ duration: 0.2 }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle>Delete chat?</AlertDialogTitle>
              <AlertDialogDescription className="break-words text-zinc-400">
                “{chatToDelete?.title || "New Chat"}” will be removed.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="border-transparent bg-zinc-700 text-white hover:bg-zinc-600 hover:text-white">
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmDelete}
                className="bg-red-600 text-white hover:bg-red-500"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </motion.div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ChatSidebar;
