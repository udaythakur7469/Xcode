import React from "react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/accountAvatar";
import { DEFAULT_PROFILE_PICTURE } from "@/constants/avatar";

type PostImageProps = {
  // The post's author. Every card used to show the picture of the user who is
  // logged in, whoever wrote the post.
  name: string;
  picture?: string | null;
};

const PostImage: React.FC<PostImageProps> = ({ name, picture }) => {
  const firstLetter = name ? name[0] : null;

  return (
    <div className="shrink-0">
      <Avatar className="mt-0.5 h-9 w-9 rounded-full">
        <AvatarImage src={picture || DEFAULT_PROFILE_PICTURE} />
        <AvatarFallback>{firstLetter}</AvatarFallback>
      </Avatar>
    </div>
  );
};
export default PostImage;
