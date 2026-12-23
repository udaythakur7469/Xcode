import React from "react";
import moment from "moment";
import { Heart, HeartOff } from "lucide-react";
import { FullPostData } from "@/features/postStore";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/accountAvatar";
import PostDataContent from "./PostDataContent";
import { DEFAULT_PROFILE_PICTURE } from "@/constants/avatar";
import { formatCount } from "@/services/countService";

type PostDataProps = { fullPostData: FullPostData };

const PostData: React.FC<PostDataProps> = ({ fullPostData }) => {
  const formatTitle = (title: string): string => {
    if (!title) return title;
    return title.charAt(0).toUpperCase() + title.slice(1);
  };

  const formattedDate = (date: string): string => {
    return moment(date).format("MMM Do YYYY");
  };

  const name = fullPostData.author.name;
  const firstLetter = name ? name[0] : null;
  const picture = fullPostData.author.picture;
  const defaultPicture = DEFAULT_PROFILE_PICTURE;

  return (
    /*
      No h-full here — this div grows to fit its content naturally.
      The parent scroll container in FullPostPanel handles all scrolling.
    */
    <div className="mx-auto w-full max-w-[680px] overflow-x-hidden px-6 pb-10 pt-6 font-sans">
      {/* Title */}
      <h1 className="whitespace-normal break-words text-2xl font-bold leading-tight tracking-tight">
        {formatTitle(fullPostData.title)}
      </h1>

      {/* Author + meta + reactions */}
      <div className="mt-5 flex flex-row items-center gap-3 border-b border-black/10 dark:border-white/10 pb-4">
        <Avatar className="h-10 w-10 rounded-full">
          <AvatarImage src={picture || defaultPicture} />
          <AvatarFallback>{firstLetter}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-semibold">{name}</span>
          <span className="text-xs text-muted-foreground">
            Updated {formattedDate(fullPostData.updatedAt)}
          </span>
        </div>

        {/* Display only: reacting happens from the post list */}
        <div className="ml-auto flex shrink-0 flex-row items-center gap-1.5">
          <span
            title="Likes"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12.5px] ${
              fullPostData.userReaction === "like"
                ? "border-brand-glow bg-brand-muted text-brand"
                : "border-black/10 dark:border-white/10 text-muted-foreground"
            }`}
          >
            <Heart
              size={14}
              className={
                fullPostData.userReaction === "like"
                  ? "[fill:var(--brand-glow)]"
                  : ""
              }
            />
            {formatCount(fullPostData.likes)}
          </span>
          <span
            title="Dislikes"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12.5px] ${
              fullPostData.userReaction === "dislike"
                ? "border-red-500/30 bg-red-500/10 text-red-500"
                : "border-black/10 dark:border-white/10 text-muted-foreground"
            }`}
          >
            <HeartOff
              size={14}
              className={
                fullPostData.userReaction === "dislike" ? "fill-red-500/30" : ""
              }
            />
            {formatCount(fullPostData.dislikes)}
          </span>
        </div>
      </div>

      {/* Tags */}
      {fullPostData.tags.length > 0 && (
        <div className="mt-4 flex flex-row flex-wrap gap-2">
          {fullPostData.tags.map((tag, index) => (
            <span
              key={index}
              className="rounded-md bg-secondary px-2.5 py-0.5 text-[12.5px] text-muted-foreground"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/*
        No flex-1, no overflow here — just a normal div that grows
        with its content and feeds into the parent scroll container.
      */}
      <div className="mt-5 overflow-x-hidden whitespace-normal break-words">
        <PostDataContent markdown={fullPostData.content} />
      </div>
    </div>
  );
};

export default PostData;
