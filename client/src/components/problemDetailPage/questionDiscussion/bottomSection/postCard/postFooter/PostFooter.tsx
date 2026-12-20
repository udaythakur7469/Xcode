import React from "react";
import { Eye, Heart, HeartOff, MessagesSquare, Share2 } from "lucide-react";
import { PostSort, usePostStore } from "@/features/postStore";
import { formatCount } from "@/services/countService";
import { useSharePostDialog } from "@/hooks/useSharePostDialog";

type PostFooterProps = {
  postId: string;
  likes: number;
  dislikes: number;
  comments: number;
  views?: number;
  // Order the list is in. The matching number is highlighted.
  highlight?: PostSort;
  userReaction?: "like" | "dislike" | null;
  onCommentsClick?: () => void;
};

// Colour of the number the list is currently ordered by
const HIGHLIGHT_CLASS = "font-semibold text-brand hover:text-brand";

// Every action in the footer is the same quiet button; only an active
// reaction takes a colour.
const ACTION_CLASS =
  "flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12.5px] text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-glow disabled:cursor-not-allowed disabled:opacity-60";

const PostFooter: React.FC<PostFooterProps> = ({
  postId,
  likes,
  dislikes,
  comments,
  views,
  highlight,
  userReaction,
  onCommentsClick,
}) => {
  const { reactToPost, isReactingToPost, getPostCardData } = usePostStore();
  const { openSharePost } = useSharePostDialog();

  // Get current post data from the store (optimistic values live here)
  const currentPost = getPostCardData?.find((post) => post.id === postId);

  // Use store data if available (post-optimistic-update), otherwise fall back to props
  const displayLikes = currentPost?.likes ?? likes;
  const displayDislikes = currentPost?.dislikes ?? dislikes;
  const displayUserReaction = currentPost?.userReaction ?? userReaction;

  const handleReaction = async (action: "like" | "dislike") => {
    if (isReactingToPost) return;
    try {
      await reactToPost(postId, action);
    } catch (error) {
      console.error("Reaction failed:", error);
    }
  };

  return (
    <div className="-ml-2 mt-2 flex flex-row items-center gap-1">
      {/* Like button */}
      <button
        type="button"
        disabled={isReactingToPost}
        aria-label="Like"
        aria-pressed={displayUserReaction === "like"}
        onClick={(e) => {
          e.stopPropagation();
          handleReaction("like");
        }}
        className={`${ACTION_CLASS} ${
          displayUserReaction === "like" || highlight === "liked"
            ? HIGHLIGHT_CLASS
            : ""
        }`}
      >
        <Heart
          size={16}
          className={`transition-all duration-150 ${
            displayUserReaction === "like"
              ? "scale-110 [fill:var(--brand-glow)]"
              : ""
          }`}
        />
        {formatCount(displayLikes)}
      </button>

      {/* Dislike button */}
      <button
        type="button"
        disabled={isReactingToPost}
        aria-label="Dislike"
        aria-pressed={displayUserReaction === "dislike"}
        onClick={(e) => {
          e.stopPropagation();
          handleReaction("dislike");
        }}
        className={`${ACTION_CLASS} ${
          displayUserReaction === "dislike"
            ? "text-red-500 hover:text-red-500"
            : highlight === "disliked"
              ? HIGHLIGHT_CLASS
              : ""
        }`}
      >
        <HeartOff
          size={16}
          className={`transition-all duration-150 ${
            displayUserReaction === "dislike" ? "scale-110 fill-red-500/30" : ""
          }`}
        />
        {formatCount(displayDislikes)}
      </button>

      {/* Comments */}
      <button
        type="button"
        aria-label="Comments"
        onClick={(e) => {
          e.stopPropagation();
          onCommentsClick?.();
        }}
        className={`${ACTION_CLASS} ${
          highlight === "commented" ? HIGHLIGHT_CLASS : ""
        }`}
      >
        <MessagesSquare size={16} />
        {formatCount(comments)}
      </button>

      {/* Views. Not clickable, it only reports how often the post was opened */}
      <span
        title="Views"
        className={`flex items-center gap-1.5 px-2 py-1 text-[12.5px] ${
          highlight === "viewed"
            ? "font-semibold text-brand"
            : "text-muted-foreground"
        }`}
      >
        <Eye size={16} />
        {formatCount(views ?? 0)}
      </span>

      {/* Share button */}
      <button
        type="button"
        aria-label="Share post"
        onClick={(e) => {
          e.stopPropagation();
          openSharePost(postId);
        }}
        className={`${ACTION_CLASS} ml-auto mr-1`}
      >
        <Share2 size={16} />
      </button>
    </div>
  );
};

export default PostFooter;
