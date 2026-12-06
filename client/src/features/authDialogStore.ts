import { create } from "zustand";
import { AuthDialogType } from "@/lib/authDialog/authDialogTypes";

// What AuthDialogHost is showing right now. Deliberately NOT persisted: the
// thing that survives a reload is the URL param plus the sessionStorage note
// (see authDialogSession.ts) - this store is rebuilt from them on load by
// useAuthDialogUrlSync, which is what keeps the dialogs opening instantly on
// click instead of waiting for the URL to update.
interface AuthDialogData {
  activeType: AuthDialogType | null;
  // Extra work the component that opened the dialog wants done after a
  // successful login/signup (ResizablePanels refreshes its revision-queue
  // state, for example). In memory only, so a reload drops it and the host
  // falls back to the default checkAuth().
  onSuccess: (() => void | Promise<void>) | null;
  setActive: (type: AuthDialogType | null) => void;
  setOnSuccess: (onSuccess: (() => void | Promise<void>) | null) => void;
}

export const useAuthDialogStore = create<AuthDialogData>()((set) => ({
  activeType: null,
  onSuccess: null,
  setActive: (type) => set({ activeType: type }),
  setOnSuccess: (onSuccess) => set({ onSuccess }),
}));
