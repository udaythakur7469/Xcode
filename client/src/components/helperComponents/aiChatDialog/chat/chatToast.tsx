"use client";

import { AnimatePresence, motion } from "framer-motion";
import React, { useEffect, useState } from "react";

type Action = { label: string; run: () => void };
type Toast = { id: number; text: string; isError: boolean; action?: Action };
let listener: ((toast: Toast) => void) | null = null;
let nextId = 0;
const emit = (text: string, isError: boolean, action?: Action) =>
  listener?.({ id: ++nextId, text, isError, action });

export const chatToast = {
  success: (text: string, action?: Action) => emit(text, false, action),
  error: (text: string) => emit(text, true),
};

// Pill centred just above the message box. Only the chat uses it, so the
// site-wide toaster keeps its own position.
export function ChatToastHost() {
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    listener = setToast;
    return () => {
      listener = null;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.action ? 4000 : 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-32 z-40 flex justify-center px-4">
      <AnimatePresence mode="wait">
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.25 }}
            className={`pointer-events-auto flex items-center gap-3 rounded-full border bg-[#2b2b2e] px-[18px] py-2 text-sm text-white shadow-2xl ${
              toast.isError ? "border-red-500/50" : "border-green-500/40"
            }`}
          >
            {toast.text}
            {toast.action && (
              <button
                type="button"
                className="font-semibold text-[var(--brand)]"
                onClick={() => {
                  setToast(null);
                  toast.action?.run();
                }}
              >
                {toast.action.label}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
