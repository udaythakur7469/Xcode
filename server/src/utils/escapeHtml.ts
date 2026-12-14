// ─── escapeHtml ──────────────────────────────────────────────────────────
//
// Email templates interpolate strings straight into HTML. Anything that
// originates from a user (display names) or from error text goes through
// this first.

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (c) => ENTITIES[c]);
