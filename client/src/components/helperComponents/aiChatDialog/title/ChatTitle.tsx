"use client";

import React from "react";
import { Search, Network } from "lucide-react";
import { useChatStore } from "@/features/chatStore";

const ChatTitle: React.FC = () => {
  const activeChatId = useChatStore((s) => s.activeChatId);

  const activePanel = useChatStore((s) => s.activePanel);
  const openTextSearch = useChatStore((s) => s.openTextSearch);
  const openNodeSearch = useChatStore((s) => s.openNodeSearch);

  return (
    <div className="flex items-center gap-3 ml-2">
      <span className="text-xl font-semibold leading-none tracking-tight">
        Nova AI
      </span>

      {/* Text Search / Node Search entry points — also reachable via
          Alt+F / Alt+G (see chatSearch/shared/useKeyboardShortcuts.ts) */}
      <button
        onClick={() => openTextSearch()}
        title="Search this chat (Alt+F)"
        className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
          activePanel === "text"
            ? "bg-[var(--brand-muted)] text-[var(--brand)]"
            : "text-zinc-400 hover:bg-zinc-800"
        }`}
      >
        <Search size={17} />
      </button>
      <button
        onClick={() => openNodeSearch(activeChatId)}
        title="Message tree (Alt+G)"
        className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
          activePanel === "node"
            ? "bg-[var(--brand-muted)] text-[var(--brand)]"
            : "text-zinc-400 hover:bg-zinc-800"
        }`}
      >
        <Network size={17} />
      </button>
    </div>
  );
};

export default ChatTitle;
