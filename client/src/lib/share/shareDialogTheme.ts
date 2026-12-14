import { SmartSharePlatform, SocialPlatform } from "@/types/share";

// The colours of the two share dialogs (ChatShareDialog and the share post
// ShareDialog), kept in one place so they always look like a pair and a tweak
// is made once.
//
// Everything here is colour only - rings instead of borders, tints instead of
// new elements - so the dialogs keep their exact size, spacing and layout.
// Tailwind only picks up class names that appear in full in the source, so
// every class is written out in full (no building "text-" + colour).

// ── Frame ─────────────────────────────────────────────────────────────────

// DialogContent: the dialog's original classes plus a plain white border (the
// dialog already has a 1px border, this only sets its colour).
export const SHARE_DIALOG_CONTENT_CLASS =
  "w-auto p-0 overflow-hidden border-white";

// The header's original classes - no tint, no coloured border.
export const SHARE_DIALOG_HEADER_CLASS = "px-5 pt-5 pb-3 border-b";

// Replaces the plain `border-t` between sections - same 1px height.
export const SHARE_DIVIDER_CLASS =
  "h-px bg-gradient-to-r from-transparent via-violet-500/30 to-transparent";

// ── Section labels ────────────────────────────────────────────────────────

export const SHARE_LABEL_CLASS = {
  link: "text-emerald-600 dark:text-emerald-300",
  primary: "text-fuchsia-600 dark:text-fuchsia-300",
  content: "text-amber-600 dark:text-amber-300",
  email: "text-emerald-600 dark:text-emerald-300",
} as const;

// ── Link row ──────────────────────────────────────────────────────────────

export const SHARE_LINK_BOX_CLASS =
  "bg-emerald-500/10 ring-1 ring-inset ring-emerald-500/25";

// Only applied before the link is copied; the "Copied" state keeps its own
// outline look.
export const SHARE_COPY_BUTTON_CLASS =
  "bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/25 dark:text-emerald-300";

// ── Social buttons ────────────────────────────────────────────────────────

// Each platform's idle look: its brand colour on the icon, a faint tint and a
// tinted border. The hover look stays where it already was (the `color` field
// of each platform in the dialogs). X has no colour of its own, so it follows
// the theme's text colour.
export const SOCIAL_IDLE_CLASS: Record<SocialPlatform, string> = {
  linkedin: "border-[#0077B5]/25 bg-[#0077B5]/5 [&>svg]:text-[#0077B5]",
  twitter:
    "border-slate-500/30 bg-slate-500/5 [&>svg]:text-slate-700 dark:[&>svg]:text-slate-200",
  whatsapp: "border-[#25D366]/25 bg-[#25D366]/5 [&>svg]:text-[#25D366]",
  reddit: "border-[#FF4500]/25 bg-[#FF4500]/5 [&>svg]:text-[#FF4500]",
  telegram: "border-[#26A5E4]/25 bg-[#26A5E4]/5 [&>svg]:text-[#26A5E4]",
  facebook: "border-[#1877F2]/25 bg-[#1877F2]/5 [&>svg]:text-[#1877F2]",
};

// ── "Create Content" options (share post dialog) ──────────────────────────

export const SMART_OPTION_CLASS: Record<
  SmartSharePlatform,
  { button: string; icon: string }
> = {
  medium: {
    button:
      "border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/15 hover:border-emerald-500/50",
    icon: "text-emerald-500 group-hover:text-emerald-400",
  },
  blog: {
    button:
      "border-sky-500/30 bg-sky-500/5 hover:bg-sky-500/15 hover:border-sky-500/50",
    icon: "text-sky-500 group-hover:text-sky-400",
  },
  notion: {
    button:
      "border-violet-500/30 bg-violet-500/5 hover:bg-violet-500/15 hover:border-violet-500/50",
    icon: "text-violet-500 group-hover:text-violet-400",
  },
  discussion: {
    button:
      "border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/15 hover:border-amber-500/50",
    icon: "text-amber-500 group-hover:text-amber-400",
  },
};

// ── Email row (chat share dialog) ─────────────────────────────────────────

export const SHARE_EMAIL_INPUT_CLASS =
  "bg-emerald-500/10 ring-1 ring-inset ring-emerald-500/25 focus:ring-emerald-400/60";

export const SHARE_EMAIL_BUTTON_CLASS =
  "bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/25 dark:text-emerald-300";
