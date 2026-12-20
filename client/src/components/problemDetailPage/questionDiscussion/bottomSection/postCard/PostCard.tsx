import React from "react";
import PostImage from "./postImage/PostImage";
import PostAuthor from "./postAuthor/PostAuthor";
import PostHeader from "./postHeader/PostHeader";
import PostFooter from "./postFooter/PostFooter";
import { PostCardData, PostSort } from "@/features/postStore";

type PostCardProps = {
  data: PostCardData;
  // Order the list is in. The number the list is ordered by is highlighted.
  sort?: PostSort;
  onClick?: () => void;
  onCommentsClick?: () => void;
};

const PostCard: React.FC<PostCardProps> = ({
  data,
  sort,
  onClick,
  onCommentsClick,
}) => {
  return (
    <div
      role="button"
      tabIndex={0}
      className="group relative flex w-full cursor-pointer select-none flex-row gap-3 rounded-xl px-3 py-3 transition-colors before:absolute before:left-[60px] before:right-3 before:top-0 before:h-px before:bg-black/10 dark:before:bg-white/10 first:before:hidden hover:bg-secondary hover:before:opacity-0 focus-visible:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-glow"
      onClick={onClick}
      onKeyDown={(event) => {
        // Only react to keys pressed on the card itself, not on the like /
        // comment / share buttons inside it
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick?.();
        }
      }}
    >
      <PostImage name={data.author.name} picture={data.author.picture} />
      <div className="flex min-w-0 flex-1 flex-col">
        <PostAuthor
          name={data.author.name}
          createdAt={data.createdAt}
          highlightDate={sort === "newest" || sort === "oldest"}
        />
        <PostHeader title={data.title} tags={data.tags} />
        <PostFooter
          postId={data.id}
          likes={data.likes}
          dislikes={data.dislikes}
          comments={data.comments}
          views={data.views}
          highlight={sort}
          userReaction={data.userReaction}
          onCommentsClick={onCommentsClick}
        />
      </div>
    </div>
  );
};

export default PostCard;
