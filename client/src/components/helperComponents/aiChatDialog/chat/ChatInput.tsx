"use client";

import { press } from "./animations";
import { motion } from "framer-motion";
import React, { useEffect, useRef, useState } from "react";
import { SendHorizontal, Square } from "lucide-react";
import { useChatStore } from "@/features/chatStore";
import ModelPicker from "./ModelPicker";

type ChatInputProps = {
  onSend: (text: string) => void;
  disabled?: boolean;
  activeChatId: string | null;
};

const ChatInput: React.FC<ChatInputProps> = ({
  onSend,
  disabled = false,
  activeChatId,
}) => {
  const getInputDraft = useChatStore((s) => s.getInputDraft);
  const setInputDraft = useChatStore((s) => s.setInputDraft);
  const clearInputDraft = useChatStore((s) => s.clearInputDraft);
  const isActivePathGenerating = useChatStore((s) => s.isActivePathGenerating);
  const abortActiveGeneration = useChatStore((s) => s.abortActiveGeneration);

  const [value, setValue] = useState(() =>
    activeChatId ? getInputDraft(activeChatId) : "",
  );
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isFlying, setIsFlying] = useState(false);

  // Swap textarea content when active chat changes
  useEffect(() => {
    const draft = activeChatId ? getInputDraft(activeChatId) : "";
    setValue(draft);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      if (draft) {
        textareaRef.current.style.height = `${Math.min(
          textareaRef.current.scrollHeight,
          200,
        )}px`;
      }
    }
    textareaRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChatId]);

  const handleSend = () => {
    const trimmed = value.trim();
    if (!trimmed || disabled || isActivePathGenerating) return;
    setIsFlying(true);
    setTimeout(() => setIsFlying(false), 400);
    onSend(trimmed);
    setValue("");
    if (activeChatId) clearInputDraft(activeChatId);
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  };

  const handleStop = () => {
    abortActiveGeneration();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      const newVal = value + "\n";
      setValue(newVal);
      if (activeChatId) setInputDraft(activeChatId, newVal);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.style.height = "auto";
          textareaRef.current.style.height = `${Math.min(
            textareaRef.current.scrollHeight,
            200,
          )}px`;
        }
      });
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newVal = e.target.value;
    setValue(newVal);
    if (activeChatId) setInputDraft(activeChatId, newVal);
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 200)}px`;
  };

  const canSend =
    value.trim().length > 0 && !disabled && !isActivePathGenerating;

  return (
    <div className="px-6 pb-4 pt-2">
      <div className="mx-auto max-w-[760px] rounded-2xl border border-zinc-700 bg-[#2b2b2e] py-2.5 pl-3 pr-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.4)] transition-[border-color,box-shadow] focus-within:border-[var(--brand)] focus-within:shadow-[0_0_0_3px_var(--brand-muted),0_8px_24px_rgba(0,0,0,0.4)]">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          aria-label="Message"
          placeholder={
            isActivePathGenerating
              ? "AI is generating a response…"
              : "Chat with Nova… (Enter to send, Ctrl+Enter for newline)"
          }
          disabled={disabled}
          rows={1}
          spellCheck={false}
          className="block max-h-[200px] w-full resize-none border-0 bg-transparent px-2 py-1 text-sm leading-relaxed text-white outline-none placeholder:text-zinc-500 disabled:cursor-not-allowed disabled:opacity-50"
        />
        <div className="mt-1 flex items-center justify-end gap-2.5">
          <ModelPicker />
          <motion.button
            whileTap={press}
            animate={
              isFlying
                ? {
                    x: [0, 10, -8, 0],
                    y: [0, -10, 8, 0],
                    opacity: [1, 0, 0, 1],
                  }
                : { x: 0, y: 0, opacity: 1 }
            }
            transition={{ duration: 0.4 }}
            type="button"
            onClick={isActivePathGenerating ? handleStop : handleSend}
            disabled={!isActivePathGenerating && !canSend}
            title={isActivePathGenerating ? "Stop generation" : "Send"}
            aria-label={isActivePathGenerating ? "Stop generation" : "Send"}
            className={`flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] text-white transition-colors ${
              isActivePathGenerating
                ? "bg-red-600 hover:bg-red-500"
                : canSend
                  ? "bg-[var(--brand)] hover:bg-[var(--brand-dim)]"
                  : "bg-zinc-700 text-zinc-500"
            }`}
          >
            {isActivePathGenerating ? (
              <Square size={14} className="fill-white" />
            ) : (
              <SendHorizontal size={16} />
            )}
          </motion.button>
        </div>
      </div>
    </div>
  );
};

export default ChatInput;
