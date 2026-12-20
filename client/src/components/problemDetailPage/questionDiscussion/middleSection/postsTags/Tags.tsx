"use client";

import React from "react";

type TagsProps = {
  title: string;
  key: number;
  onTagClick?: (tagName: string) => void;
  isActive?: boolean;
  isDeselectAll?: boolean;
};

const Tags: React.FC<TagsProps> = (
  { title, onTagClick, isActive = false, isDeselectAll = false },
  ref,
) => {
  const handleClick = () => {
    if (onTagClick) {
      onTagClick(title);
    }
  };

  return (
    <div
      ref={ref}
      className={`inline-flex w-auto cursor-pointer items-center justify-center whitespace-nowrap rounded-full border px-3 py-1 text-[12.5px] transition-colors ${
        isDeselectAll
          ? "border-red-500/30 bg-red-500/10 text-red-500 hover:bg-red-500/15"
          : isActive
            ? "border-transparent bg-brand-muted font-semibold text-brand"
            : "border-black/10 dark:border-white/10 text-muted-foreground hover:border-black/25 dark:hover:border-white/25 hover:text-foreground"
      }`}
      onClick={handleClick}
    >
      {title}
    </div>
  );
};
export default Tags;
