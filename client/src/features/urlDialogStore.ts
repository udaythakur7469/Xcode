import { create } from "zustand";
import {
  ActiveUrlDialogs,
  UrlDialogData,
  UrlDialogId,
} from "@/lib/urlDialog/urlDialogTypes";

interface UrlDialogState {
  // The URL-driven dialogs that are open right now, each with its URL value
  // and the extra data it was opened with. Absent = closed.
  active: ActiveUrlDialogs;
  openUrlDialogState: (
    dialog: UrlDialogId,
    value: string,
    data?: UrlDialogData,
  ) => void;
  closeUrlDialogState: (dialog: UrlDialogId) => void;
}

// Only holds what is open. Opening and closing through the URL (and
// sessionStorage) goes through lib/urlDialog/urlDialogController.ts - call
// these two through it, never directly, or the URL and the store drift apart.
export const useUrlDialogStore = create<UrlDialogState>((set) => ({
  active: {},

  openUrlDialogState: (dialog, value, data = {}) =>
    set((state) => ({
      active: { ...state.active, [dialog]: { value, data } },
    })),

  closeUrlDialogState: (dialog) =>
    set((state) => {
      if (!state.active[dialog]) return state;

      const rest = { ...state.active };
      delete rest[dialog];
      return { active: rest };
    }),
}));
