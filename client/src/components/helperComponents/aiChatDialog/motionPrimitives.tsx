"use client";

// Framer Motion replacements for CSS spin and pulse animations.
import React from "react";
import { motion } from "framer-motion";

export const Spinner = ({ children }: { children: React.ReactNode }) => (
  <motion.span
    className="inline-flex"
    animate={{ rotate: 360 }}
    transition={{ duration: 0.8, ease: "linear", repeat: Infinity }}
  >
    {children}
  </motion.span>
);

export const Skeleton = ({ className }: { className?: string }) => (
  <motion.div
    className={`rounded-md bg-zinc-700/60 ${className ?? ""}`}
    animate={{ opacity: [1, 0.5, 1] }}
    transition={{ duration: 2, ease: "easeInOut", repeat: Infinity }}
  />
);
