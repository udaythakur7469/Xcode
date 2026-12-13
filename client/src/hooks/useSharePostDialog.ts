"use client";

import { useCallback } from "react";
import { useUrlDialogStore } from "@/features/urlDialogStore";
import { useUrlDialog } from "@/hooks/useUrlDialog";

/**
 * Open / closed state of the share post dialog, kept in the URL
 * (?sharePost=<postId>) so a reload brings it back. PostFooter and
 * FullPostPanel just call openSharePost(postId) - the dialog itself is
 * rendered once, by SharePostDialogHost in DiscussionSection, instead of one
 * copy per post card.
 */
export const useSharePostDialog = () => {
  const { open, close } = useUrlDialog();
  const entry = useUrlDialogStore((state) => state.active.sharePost);

  const openSharePost = useCallback(
    (postId: string) => open("sharePost", postId),
    [open],
  );

  const closeSharePost = useCallback(() => close("sharePost"), [close]);

  return {
    isSharePostOpen: entry !== undefined,
    sharePostId: entry?.value ?? null,
    openSharePost,
    closeSharePost,
  };
};
