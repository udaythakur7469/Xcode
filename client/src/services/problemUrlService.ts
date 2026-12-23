// ─────────────────────────────────────────────────────────────
// Problem URL Service
// Builds the URL of a problem's detail page, in the same format the
// rest of the app links to it
// Place this file at: src/services/problemUrlService.ts
// ─────────────────────────────────────────────────────────────

export const getProblemDetailUrl = (title: string): string =>
  `/problems/problem-detail?title=${encodeURIComponent(title)}&tab=description`;
