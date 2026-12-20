import React from "react";
import { relativeDate } from "@/services/dateService";

type PostAuthorProps = {
  name: string;
  // ISO date string of when the post was created
  createdAt?: string;
  // Used while the list is sorted by date
  highlightDate?: boolean;
};

const PostAuthor: React.FC<PostAuthorProps> = ({
  name,
  createdAt,
  highlightDate = false,
}) => {
  return (
    <div className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
      <span className="truncate">{name}</span>
      {createdAt && (
        <>
          <span aria-hidden="true" className="opacity-50">
            ·
          </span>
          <span
            className={`shrink-0 transition-colors ${
              highlightDate ? "font-semibold text-brand" : ""
            }`}
            title={new Date(createdAt).toLocaleString()}
          >
            {relativeDate(createdAt)}
          </span>
        </>
      )}
    </div>
  );
};
export default PostAuthor;
