"use client";

import { pop } from "./animations";
import { motion } from "framer-motion";
import React, { Fragment } from "react";
import { Check, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useChatStore } from "@/features/chatStore";
import { MODEL_GROUPS, MODEL_LABELS } from "./models";

export default function ModelPicker() {
  const aiModel = useChatStore((s) => s.aiModel);
  const setAiModel = useChatStore((s) => s.setAiModel);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="AI model"
          className="flex select-none items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-white transition-colors hover:bg-white/10"
        >
          {MODEL_LABELS[aiModel]}
          <ChevronDown size={12} className="opacity-60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        asChild
        side="top"
        align="end"
        sideOffset={8}
        className="!animate-none z-[10000] max-h-[min(340px,50dvh)] w-[190px] overflow-y-auto rounded-xl border-zinc-700 bg-[#18181b] p-1.5 text-white"
      >
        <motion.div {...pop}>
        {MODEL_GROUPS.map((group, index) => (
          <Fragment key={group.join()}>
            {index > 0 && <DropdownMenuSeparator className="bg-zinc-700" />}
            {group.map((model) => (
              <DropdownMenuItem
                key={model}
                onSelect={() => setAiModel(model)}
                className={`cursor-pointer justify-between px-2.5 py-1.5 text-[13px] focus:bg-[#2b2b2e] ${
                  aiModel === model ? "text-green-500 focus:text-green-500" : "focus:text-white"
                }`}
              >
                {MODEL_LABELS[model]}
                {aiModel === model && <Check size={14} />}
              </DropdownMenuItem>
            ))}
          </Fragment>
        ))}
        </motion.div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
