"use client";

import { rise, sendIn, pop, press } from "./animations";
import { motion } from "framer-motion";
import React, { useEffect, useRef, useState } from "react";
import {
  Copy,
  RotateCcw,
  Pencil,
  Check,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";
import {
  MessageNode,
  MessageFeedback,
  AiModel,
  useChatStore,
} from "@/features/chatStore";
import { formatDate } from "@/services/dateService";
import BranchNavigator from "./BranchNavigator";
import { chatToast } from "./chatToast";
import { MODEL_LABELS } from "./models";

type ChatBubbleProps = {
  message: MessageNode;
  isActivePathGenerating: boolean;
  onRegenerate: (userMessageId: string) => void;
  onEditSave: (userMessageId: string, newText: string) => void;
  onRetry: (messageId: string) => void;
  isLast: boolean;
  chatId: string;
};

const ChatBubble: React.FC<ChatBubbleProps> = ({
  message,
  isActivePathGenerating,
  onRegenerate,
  onEditSave,
  onRetry,
  isLast,
  chatId,
}) => {
  const isUser = message.role === "user";
  const isThinking = message.status === "thinking";
  const isError = message.status === "error";
  const isAborted = message.status === "aborted";
  const isSending = message.status === "sending";

  const setEditingState = useChatStore((s) => s.setEditingState);
  const setFeedback = useChatStore((s) => s.setFeedback);

  // Entry animation only for messages created a moment ago
  const [isFresh] = useState(() => {
    const createdAt = Number(message.clientKey?.split("-").pop());
    return Date.now() - createdAt < 1000;
  });

  // ── Copy ──────────────────────────────────────────────────────────────────
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(message.text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  // ── Feedback (Like / Dislike) — AI bubbles only ───────────────────────────
  const handleFeedback = (value: "LIKE" | "DISLIKE") => {
    // Toggle off if already selected
    const newFeedback: MessageFeedback =
      message.feedback === value ? null : value;
    setFeedback(message.id, newFeedback);
  };

  // ── Edit state ────────────────────────────────────────────────────────────
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);

  // Register editing state in the store so ChatContainerSidebar can guard
  // chat switches while an edit textarea is open.
  useEffect(() => {
    // Only the bubble being edited may set or clear the shared edit state
    if (!isEditing) return;
    setEditingState({ chatId, messageId: message.id });
    return () => setEditingState(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing]);

  // Watch store editingState: if cleared externally (chat-switch guard confirmed
  // exit), close edit mode silently without showing another dialog.
  const storeEditingState = useChatStore((s) => s.editingState);
  useEffect(() => {
    if (isEditing && storeEditingState === null) {
      setIsEditing(false);
      setEditValue("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeEditingState]);

  const enterEditMode = () => {
    setEditValue(message.text);
    setIsEditing(true);
    setTimeout(() => {
      editTextareaRef.current?.focus();
      const len = editTextareaRef.current?.value.length ?? 0;
      editTextareaRef.current?.setSelectionRange(len, len);
    }, 0);
  };

  const exitEditMode = () => {
    setIsEditing(false);
    setEditValue("");
  };

  // ── Edit save ─────────────────────────────────────────────────────────────
  // No AlertDialog needed — branching means nothing is deleted.
  const handleEditSaveClick = () => {
    const trimmed = editValue.trim();

    if (!trimmed) {
      chatToast.error("Please write a message first");
      return;
    }
    if (trimmed === message.text) {
      chatToast.error("Please edit the message before saving");
      return;
    }

    exitEditMode();
    onEditSave(message.id, trimmed);
  };

  const handleEditKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      setEditValue((v) => v + "\n");
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      handleEditSaveClick();
    }
    if (e.key === "Escape") exitEditMode();
  };

  const handleEditTextareaChange = (
    e: React.ChangeEvent<HTMLTextAreaElement>,
  ) => {
    setEditValue(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 240)}px`;
  };

  // ── Display flags ─────────────────────────────────────────────────────────
  // Edit, Retry and Regenerate hidden while the active path is generating
  const showDestructiveActions = !isActivePathGenerating;
  const failed = isUser && isError;
  const copyIcon = copied ? (
    <Check size={13} className="text-green-400" />
  ) : (
    <Copy size={13} />
  );
  const actionRow = `mt-1 flex min-h-[26px] flex-wrap items-center gap-1 text-[11px] text-zinc-400 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 ${
    isLast ? "opacity-100" : "opacity-0"
  }`;
  const modelName = message.aiModel
    ? (MODEL_LABELS[message.aiModel as AiModel] ?? message.aiModel)
    : null;

  return (
    <motion.div
      {...(isUser ? sendIn : rise)}
      initial={isFresh ? (isUser ? sendIn : rise).initial : false}
      data-message-id={message.id}
      className={`group mb-5 flex flex-col ${isUser ? "items-end" : "items-start"}`}
    >
      {isEditing ? (
        <motion.div
          {...pop}
          className="w-full rounded-2xl border border-[var(--brand)] bg-[#2b2b2e] px-4 pb-3 pt-3.5"
        >
          <textarea
            ref={editTextareaRef}
            value={editValue}
            onChange={handleEditTextareaChange}
            onKeyDown={handleEditKeyDown}
            aria-label="Edit your message"
            placeholder="Edit your message…"
            className="mb-2.5 block min-h-[80px] w-full resize-y border-0 bg-transparent px-2.5 py-2 text-sm leading-[1.7] text-white outline-none"
          />
          <div className="flex justify-end gap-1">
            <button
              onClick={exitEditMode}
              className="rounded-md px-3.5 py-[5px] text-sm text-white hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              onClick={handleEditSaveClick}
              disabled={!editValue.trim() || editValue.trim() === message.text}
              className="rounded-md bg-[var(--brand-dim)] px-3.5 py-[5px] text-sm text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Save
            </button>
          </div>
        </motion.div>
      ) : isUser ? (
        <div
          data-message-bubble
          className="max-w-[75%] whitespace-pre-wrap break-words rounded-[16px_16px_4px_16px] bg-gradient-to-br from-[var(--brand)] to-[var(--brand-dim)] px-4 py-2.5 text-sm text-white shadow-[0_4px_14px_rgba(22,163,74,0.2)]"
        >
          {message.text}
        </div>
      ) : (
        <div
          data-message-bubble
          className="w-full rounded-lg text-sm leading-relaxed text-white"
        >
          {isThinking ? (
            <span aria-label="Generating">
              {[0, 0.15, 0.3].map((delay) => (
                <motion.i
                  key={delay}
                  className="mx-0.5 inline-block h-[7px] w-[7px] rounded-full bg-[var(--brand)]"
                  animate={{ opacity: [1, 0.25, 1] }}
                  transition={{ duration: 1, repeat: Infinity, delay }}
                />
              ))}
            </span>
          ) : isAborted ? (
            <motion.p {...rise} className="text-xs italic text-zinc-400">
              Generation stopped
            </motion.p>
          ) : isError ? (
            <motion.p {...rise} className="text-xs text-red-400">
              {message.text || "Failed to generate response"}
            </motion.p>
          ) : (
            <motion.div
              key={message.status}
              {...rise}
              initial={isFresh ? rise.initial : false}
              className="whitespace-pre-wrap break-words"
            >
              {message.text}
            </motion.div>
          )}
        </div>
      )}

      {!isEditing && !isThinking && !isSending && (
        <div className={actionRow}>
          <BranchNavigator message={message} />
          {isUser ? (
            <>
              <ActionButton
                onClick={handleCopy}
                title="Copy message"
                label={copied ? "Copied!" : "Copy"}
                icon={copyIcon}
              />
              {showDestructiveActions && !failed && (
                <ActionButton
                  onClick={enterEditMode}
                  title="Edit message"
                  label="Edit"
                  icon={<Pencil size={13} />}
                />
              )}
              {showDestructiveActions && failed && (
                <ActionButton
                  onClick={() => onRetry(message.id)}
                  title="Retry sending"
                  label="Retry"
                  icon={<RotateCcw size={13} />}
                />
              )}
            </>
          ) : (
            <>
              {!isAborted && !isError && (
                <>
                  <ActionButton
                    onClick={handleCopy}
                    title="Copy message"
                    label={copied ? "Copied!" : "Copy"}
                    icon={copyIcon}
                  />
                  <ActionButton
                    onClick={() => handleFeedback("LIKE")}
                    title="Like response"
                    icon={
                      <ThumbsUp
                        size={13}
                        className={
                          message.feedback === "LIKE"
                            ? "fill-green-400 text-green-400"
                            : ""
                        }
                      />
                    }
                    active={message.feedback === "LIKE"}
                  />
                  <ActionButton
                    onClick={() => handleFeedback("DISLIKE")}
                    title="Dislike response"
                    icon={
                      <ThumbsDown
                        size={13}
                        className={
                          message.feedback === "DISLIKE"
                            ? "fill-red-400 text-red-400"
                            : ""
                        }
                      />
                    }
                    active={message.feedback === "DISLIKE"}
                  />
                </>
              )}
              {showDestructiveActions && message.parentId && (
                <ActionButton
                  onClick={() => onRegenerate(message.parentId as string)}
                  title="Regenerate response"
                  label="Regenerate"
                  icon={<RotateCcw size={13} />}
                />
              )}
              {modelName && <span className="ml-1">{modelName}</span>}
            </>
          )}
        </div>
      )}
      {failed && (
        <p className="text-xs italic text-red-400">Failed to send message</p>
      )}
    </motion.div>
  );
};

// ── Small reusable action button ──────────────────────────────────────────────

type ActionButtonProps = {
  onClick: () => void;
  title: string;
  label?: string;
  icon: React.ReactNode;
  active?: boolean;
};

const ActionButton: React.FC<ActionButtonProps> = ({
  onClick,
  title,
  label,
  icon,
  active = false,
}) => (
  <motion.button
    whileTap={press}
    type="button"
    onClick={onClick}
    title={title}
    aria-label={title}
    className={`flex items-center gap-1.5 rounded-md px-[7px] py-1 font-medium transition-colors hover:bg-[#2b2b2e] hover:text-zinc-200 ${
      active ? "bg-[#2b2b2e] text-zinc-200" : ""
    }`}
  >
    {icon}
    {label}
  </motion.button>
);

export default ChatBubble;