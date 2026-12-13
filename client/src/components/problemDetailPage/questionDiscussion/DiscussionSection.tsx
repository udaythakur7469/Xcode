"use client";

import React from "react";
import TopSection from "./topSection/TopSection";
import MiddleSection from "./middleSection/MiddleSection";
import BottomSection from "./bottomSection/BottomSection";
import SharePostDialogHost from "./bottomSection/postCard/sharePost/SharePostDialogHost";
import { usePostStore } from "@/features/postStore";
import { DiscussionSectionSkeleton } from "./DiscussionSectionSkeleton";

const DiscussionSection: React.FC = () => {
  const { isGettingPostCardData, isFetchingCombinedTags } = usePostStore();

  const isLoading = isGettingPostCardData || isFetchingCombinedTags;

  return (
    <div className="flex flex-col h-full w-full gap-2 px-3 relative">
      {/* Loading Overlay */}
      {isLoading && <DiscussionSectionSkeleton />}

      <div className="h-[50px]">
        <TopSection />
      </div>
      <div className="h-[90px]">
        <MiddleSection />
      </div>
      <div className="flex-1">
        <BottomSection />
      </div>

      {/* The one share post dialog for every post card and the full post
          panel. Here rather than in BottomSection because that swaps its
          whole content for a spinner while posts are being searched. */}
      <SharePostDialogHost />
    </div>
  );
};

export default DiscussionSection;
