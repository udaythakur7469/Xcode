import React, { useEffect } from "react";
import { ArrowLeft, Share2 } from "lucide-react";
import { usePostStore } from "@/features/postStore";
import { motion } from "framer-motion";
import PostData from "./PostData";
import { useCommentPanel } from "@/context/commentPanelContext";
import { useSharePostDialog } from "@/hooks/useSharePostDialog";
import { useSearchParams } from "next/navigation";
import { addRecentlyViewedPost } from "@/services/recentlyViewedPosts";
import { Skeleton } from "@/components/ui/skeleton";

type FullPostPanelProps = {
  postId: string | null;
  onClose: () => void;
};

// Shown while the post is being fetched. Same shape as PostData so the page
// does not jump when the real post arrives.
const FullPostSkeleton: React.FC = () => (
  <div className="mx-auto w-full max-w-[680px] px-6 pb-10 pt-6">
    <Skeleton className="h-8 w-[80%] rounded-md" />
    <div className="mt-5 flex flex-row items-center gap-3 border-b border-black/10 dark:border-white/10 pb-4">
      <Skeleton className="h-10 w-10 rounded-full" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-32 rounded" />
        <Skeleton className="h-3 w-24 rounded" />
      </div>
      <div className="ml-auto flex flex-row gap-2">
        <Skeleton className="h-7 w-14 rounded-full" />
        <Skeleton className="h-7 w-14 rounded-full" />
      </div>
    </div>
    <div className="mt-4 flex flex-row gap-2">
      <Skeleton className="h-6 w-20 rounded-md" />
      <Skeleton className="h-6 w-24 rounded-md" />
    </div>
    <div className="mt-6 flex flex-col gap-3">
      <Skeleton className="h-4 w-[95%] rounded" />
      <Skeleton className="h-4 w-[88%] rounded" />
      <Skeleton className="h-4 w-[92%] rounded" />
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-4 w-[60%] rounded" />
    </div>
  </div>
);

const FullPostPanel: React.FC<FullPostPanelProps> = ({ postId, onClose }) => {
  const {
    getFullPostById,
    fullPostData,
    isGettingFullPost,
    fullPostError,
    registerPostView,
  } = usePostStore();

  const { setIsOpen } = useCommentPanel();
  const { openSharePost } = useSharePostDialog();

  useEffect(() => {
    if (postId) {
      getFullPostById(postId);
    }
  }, [postId, getFullPostById]);

  // Opening a post counts as one view for the "Most viewed" sort. The server
  // ignores repeat views from the same person and the author's own views.
  useEffect(() => {
    if (postId) {
      registerPostView(postId);
    }
  }, [postId, registerPostView]);

  const problemTitle = useSearchParams().get("title");

  useEffect(() => {
    if (problemTitle && postId && String(fullPostData?.id) === postId) {
      addRecentlyViewedPost({
        id: postId,
        title: fullPostData!.title,
        problemTitle,
      });
    }
  }, [fullPostData, postId, problemTitle]);

  const closePanels = () => {
    onClose();
    setIsOpen(false);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-[40]">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3 }}
        className="pointer-events-auto absolute inset-0 bg-black/50"
        onClick={onClose}
      />

      {/* Sliding Panel */}
      <motion.div
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "tween", duration: 0.3, ease: "easeInOut" }}
        className="pointer-events-auto absolute right-0 top-0 flex h-full w-full flex-col overflow-x-hidden bg-background shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-black/10 dark:border-white/10 px-2 py-1.5">
          <button
            onClick={() => closePanels()}
            className="inline-flex items-center gap-1.5 rounded-lg py-1.5 pl-2 pr-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-glow"
            aria-label="Close"
          >
            <ArrowLeft size={16} />
            All solutions
          </button>

          {/* Share button — SharePostDialogHost hands the loaded post to the
              dialog, so it skips the fetch */}
          {fullPostData && !isGettingFullPost && postId && (
            <button
              onClick={() => openSharePost(postId)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-glow"
              aria-label="Share post"
            >
              <Share2 size={14} />
              Share
            </button>
          )}
        </div>

        {/* Scroll container */}
        <div
          className="flex-1 overflow-y-auto overflow-x-hidden"
          style={{ scrollbarWidth: "thin", scrollbarColor: "#888 transparent" }}
        >
          {isGettingFullPost && <FullPostSkeleton />}

          {fullPostError && (
            <div className="p-6 text-center text-sm text-red-500">
              Error: {fullPostError}
            </div>
          )}

          {fullPostData && !isGettingFullPost && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.4 }}
            >
              <PostData fullPostData={fullPostData} />
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default FullPostPanel;
