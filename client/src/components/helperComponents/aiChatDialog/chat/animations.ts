// Shared Framer Motion presets for the AI chat.
export const rise = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25, ease: "easeOut" },
} as const;

export const sendIn = {
  initial: { opacity: 0, y: 48, scale: 0.92 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: { duration: 0.4, ease: [0.2, 0.9, 0.3, 1.2] },
} as const;

export const pop = {
  initial: { opacity: 0, scale: 0.97 },
  animate: { opacity: 1, scale: 1 },
  transition: { duration: 0.18, ease: "easeOut" },
} as const;

export const press = { scale: 0.95 } as const;
