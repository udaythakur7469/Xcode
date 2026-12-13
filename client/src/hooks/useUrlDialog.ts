"use client";

import { useCallback } from "react";
import { useUrlDialogStore } from "@/features/urlDialogStore";
import {
  closeUrlDialog,
  openUrlDialog,
  OpenUrlDialogOptions,
} from "@/lib/urlDialog/urlDialogController";
import { replaceUrlDialogUrl } from "@/lib/urlDialog/urlDialogHistory";
import { UrlDialogId } from "@/lib/urlDialog/urlDialogTypes";

/**
 * The generic way to open or close a URL-driven dialog (the AI chat, the chat
 * share dialog, the share post dialog). The dialogs read their own state
 * through useAiChatDialog / useChatShareDialog / useSharePostDialog, which are
 * thin wrappers around this - use those in components.
 *
 * Deliberately doesn't use useSearchParams or useRouter, so any component can
 * call this without needing a Suspense boundary around it. open and close are
 * stable between renders, so they're safe in effect dependency lists.
 */
export const useUrlDialog = () => {
  const active = useUrlDialogStore((state) => state.active);

  const open = useCallback(
    (dialog: UrlDialogId, value: string, options: OpenUrlDialogOptions = {}) =>
      openUrlDialog(dialog, value, options, replaceUrlDialogUrl),
    [],
  );

  const close = useCallback(
    (dialog: UrlDialogId) => closeUrlDialog(dialog, replaceUrlDialogUrl),
    [],
  );

  return { active, open, close };
};
