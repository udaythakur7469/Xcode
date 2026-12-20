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
    <div className="relative flex h-full w-full flex-col gap-2 px-3">
      {/* Loading Overlay */}
      {isLoading && (
        <div className="absolute inset-0 z-30 bg-background">
          <DiscussionSectionSkeleton />
        </div>
      )}

      <div className="h-[50px] shrink-0">
        <TopSection />
      </div>
      <div className="h-[90px] shrink-0">
        <MiddleSection />
      </div>
      {/* min-h-0 lets this area shrink to the space left in the panel, which
          is what gives the post list below its own scroll area */}
      <div className="min-h-0 flex-1">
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
