import React from "react";

type PostHeaderProps = {
  title: string;
  tags: { name: string }[];
};

const PostHeader: React.FC<PostHeaderProps> = ({ title, tags }) => {
  const displayTags = tags.slice(0, 5);
  const remainingTags = tags.length - 5;
  const hasMoreTags = tags.length > 5;

  return (
    <div className="mb-1 mt-0.5">
      {/* Title */}
      <h2 className="mb-1.5 line-clamp-2 break-words text-[15px] font-semibold leading-snug text-foreground">
        {title}
      </h2>

      {/* Tags */}
      <div className="flex flex-wrap gap-1.5">
        {displayTags.map((tag, index) => (
          <span
            key={index}
            className="rounded-md bg-secondary px-2 py-0.5 text-xs text-muted-foreground transition-colors group-hover:bg-background"
          >
            {tag.name}
          </span>
        ))}
        {hasMoreTags && (
          <span className="rounded-md bg-secondary px-2 py-0.5 text-xs text-muted-foreground transition-colors group-hover:bg-background">
            +{remainingTags}
          </span>
        )}
      </div>
    </div>
  );
};
export default PostHeader;
