"use client";

import React from "react";
import ShareDialog from "./ShareDialog";
import { usePostStore } from "@/features/postStore";
import { useSharePostDialog } from "@/hooks/useSharePostDialog";
import { useRetainedValue } from "@/hooks/useRetainedValue";

// The only place the share post dialog is rendered. PostFooter (one per post
// card) and FullPostPanel each used to render their own copy with their own
// open/closed state; now they just call openSharePost(postId) and this shows
// the dialog while ?sharePost= is active - which is also what lets a reload
// bring it back, since no single card has to be on screen for that.
//
// Stays mounted once it has a post (so the close animation plays), and is
// keyed by the post so ShareDialog's fetched data never carries over from one
// post to another.
const SharePostDialogHost: React.FC = () => {
  const { isSharePostOpen, sharePostId, closeSharePost } = useSharePostDialog();
  const fullPostData = usePostStore((state) => state.fullPostData);

  const postId = useRetainedValue(sharePostId);
  if (!postId) return null;

  // The full post panel already has the post loaded; hand it over so the
  // dialog can skip its own fetch, same as before.
  const prefetchedPost =
    fullPostData && String(fullPostData.id) === postId ? fullPostData : null;

  return (
    <ShareDialog
      key={postId}
      isOpen={isSharePostOpen}
      onClose={closeSharePost}
      postId={postId}
      prefetchedPost={prefetchedPost}
    />
  );
};

export default SharePostDialogHost;
