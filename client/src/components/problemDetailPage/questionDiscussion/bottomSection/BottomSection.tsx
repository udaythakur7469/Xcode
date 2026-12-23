"use client";

import React, { useEffect, useRef, useState } from "react";
import PostCard from "./postCard/PostCard";
import {
  DraftPostData,
  PostCardData,
  usePostStore,
} from "@/features/postStore";
import { useRouter, useSearchParams } from "next/navigation";
import { List, Loader2, MessageSquareText, SearchX } from "lucide-react";
import DraftPostDropdown from "./postCard/postCardDropdown/DraftPostDropdown";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import PostDialogBox from "../middleSection/dialogBox/PostDialogBox";
import FullPostPanel from "./postCard/fullPostPanel/FullPostPanel";
import { AnimatePresence } from "framer-motion";
import { useCommentPanel } from "@/context/commentPanelContext";
import { useSocket } from "@/context/socketContext";
import { PostCardSkeleton } from "../DiscussionSectionSkeleton";
import SortSwitcher from "./SortSwitcher";

type BottomSectionProps = {};

const BottomSection: React.FC<BottomSectionProps> = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const problemTitle = searchParams.get("title") as string;

  // Read post ID from URL — this is the source of truth for which post is open
  const postIdFromUrl = searchParams.get("post");

  const {
    getPostCards,
    loadMorePosts,
    getPostCardData,
    postCardError,
    postsPagination,
    isLoadingMorePosts,
    searchResults,
    isSearchingPosts,
    searchPostsError,
    searchPagination,
    isLoadingMoreSearch,
    loadMoreSearchResults,
    isGettingPostCardData,
    isFetchingCombinedTags,
    applyRemotePostReaction,
    activeSearchQuery,
    postSort,
    changePostSort,
    isChangingPostSort,
  } = usePostStore();

  const { getDraftPosts, DraftPosts, isGettingDraftPosts, DraftPostError } =
    usePostStore();

  const [draftPosts, setDraftPosts] = useState<DraftPostData[]>([]);
  const [posts, setPosts] = useState<PostCardData[]>([]);
  const [showDraftPostsDropdown, setShowDraftPostsDropdown] =
    useState<boolean>(false);
  const [draftPostsExist, setDraftPostsExist] = useState<boolean>(false);
  const [hasFetched, setHasFetched] = useState(false);
  const [isPostDialogBoxOpen, setIsPostDialogBoxOpen] = useState(false);
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  // Sits under the last post. Becoming visible inside the scroll area means
  // the user has reached the end of what is loaded.
  const sentinelRef = useRef<HTMLDivElement>(null);

  // Stable refs — updated every render so the scroll handler always reads
  // the latest values without needing to be re-registered
  const hasNextPageRef = useRef(false);
  const isLoadingMoreRef = useRef(false);
  const isInSearchModeRef = useRef(false);
  const problemTitleRef = useRef(problemTitle);
  const loadMoreRef = useRef<() => void>(() => {});

  const { setPostId, setIsOpen } = useCommentPanel();
  const { socket } = useSocket();

  // ── Derive panel open state from URL ─────────────────────────────────────
  // isFullPostPanelOpen and selectedPostId are now derived from the URL,
  // not from local state. This makes them reload-proof and shareable.
  const isFullPostPanelOpen = postIdFromUrl !== null;
  const selectedPostId = postIdFromUrl;

  // ── Sync comment panel context when URL post param changes ────────────────
  // On initial load with ?post=123 in URL: open comment panel + set postId.
  // On close (post param removed): close comment panel.
  useEffect(() => {
    if (postIdFromUrl) {
      setPostId(postIdFromUrl);
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  }, [postIdFromUrl]);

  // ── Socket ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !getPostCardData) return;
    const postIds = getPostCardData.map((p) => p.id);
    postIds.forEach((id) => socket.emit("post:join", id));
    const handleReactionUpdate = (payload: {
      postId: number;
      likes: number;
      dislikes: number;
    }) => applyRemotePostReaction(payload);
    socket.on("post:reaction:updated", handleReactionUpdate);
    return () => {
      postIds.forEach((id) => socket.emit("post:leave", id));
      socket.off("post:reaction:updated", handleReactionUpdate);
    };
  }, [socket, getPostCardData, applyRemotePostReaction]);

  // ── Initial fetch ─────────────────────────────────────────────────────────
  // Post list fetch is non-blocking — FullPostPanel fetches its own data
  // independently via getFullPostById, so even if this hasn't completed,
  // the panel can load and display the post.
  useEffect(() => {
    if (
      problemTitle &&
      !isGettingPostCardData &&
      !isFetchingCombinedTags &&
      !hasFetched
    ) {
      getPostCards(problemTitle);
      getDraftPosts(problemTitle);
      setHasFetched(true);
    }
  }, [
    problemTitle,
    getPostCards,
    getDraftPosts,
    isGettingPostCardData,
    isFetchingCombinedTags,
    hasFetched,
  ]);

  // ── Sync store → local state ──────────────────────────────────────────────
  useEffect(() => {
    if (getPostCardData) setPosts(getPostCardData);
    if (DraftPosts) setDraftPosts(DraftPosts);
    if (draftPosts.length > 0) setDraftPostsExist(true);
  }, [getPostCardData, DraftPosts]);

  // ── Derived values ────────────────────────────────────────────────────────
  const isInSearchMode = searchResults !== null;
  const displayPosts = isInSearchMode ? searchResults! : posts;
  const hasNextPage = isInSearchMode
    ? (searchPagination?.hasNextPage ?? false)
    : (postsPagination?.hasNextPage ?? false);
  const isLoadingMore = isInSearchMode
    ? isLoadingMoreSearch
    : isLoadingMorePosts;

  // ── Keep refs fresh every render ──────────────────────────────────────────
  hasNextPageRef.current = hasNextPage;
  isLoadingMoreRef.current = isLoadingMore;
  isInSearchModeRef.current = isInSearchMode;
  problemTitleRef.current = problemTitle;
  loadMoreRef.current = () => {
    if (isLoadingMoreRef.current || !hasNextPageRef.current) return;
    if (isInSearchModeRef.current) {
      loadMoreSearchResults();
    } else {
      loadMorePosts(problemTitleRef.current);
    }
  };

  // ── Infinite scroll ──────────────────────────────────────────────────────
  // The observer is created again whenever the list, the page state or the
  // loading state changes. Observing starts with an immediate check, so when
  // the loaded posts do not even fill the scroll area (the sentinel is already
  // visible) the next page is requested right away.
  useEffect(() => {
    if (isSearchingPosts || isChangingPostSort) return;

    const container = scrollContainerRef.current;
    const sentinel = sentinelRef.current;
    if (!container || !sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMoreRef.current();
      },
      { root: container, rootMargin: "0px 0px 160px 0px" },
    );
    observer.observe(sentinel);

    return () => observer.disconnect();
  }, [
    isSearchingPosts,
    isChangingPostSort,
    displayPosts.length,
    hasNextPage,
    isLoadingMore,
    isInSearchMode,
  ]);

  // ── Click-outside closes draft dropdown ───────────────────────────────────
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setShowDraftPostsDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleFloatingButtonClick = () =>
    setShowDraftPostsDropdown((prev) => !prev);

  const handleDraftClick = (draftId: string) => {
    setSelectedDraftId(draftId);
    setIsPostDialogBoxOpen(true);
    setShowDraftPostsDropdown(false);
  };

  const handleDialogClose = () => {
    setIsPostDialogBoxOpen(false);
    setSelectedDraftId(null);
    if (problemTitle) getDraftPosts(problemTitle);
  };

  // Opening a post: router.push so back button closes the panel naturally
  const handlePostCardClick = (postId: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", "discussion");
    params.set("post", postId);
    router.push(`?${params.toString()}`);
  };

  // Closing a post: router.replace so it doesn't add a history entry
  const handleFullPostPanelClose = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("post");
    router.replace(`?${params.toString()}`);
  };

  // The list is empty while it is fetched again, either because the search
  // text changed or because another order was picked
  const isReordering = isSearchingPosts || isChangingPostSort;
  const errorMessage = postCardError || searchPostsError;
  const total = isInSearchMode
    ? searchPagination?.total
    : postsPagination?.total;

  const renderCount = () => {
    if (isReordering) return "Loading posts";
    if (total === undefined) return null;
    const amount = (
      <span className="font-semibold text-foreground">
        {total.toLocaleString()}
      </span>
    );
    return isInSearchMode ? (
      <>
        {amount} {total === 1 ? "result" : "results"} for “{activeSearchQuery}”
      </>
    ) : (
      <>
        {amount} {total === 1 ? "post" : "posts"}
      </>
    );
  };

  return (
    <>
      <div className="relative flex h-full flex-col">
        {/* Count on the left, drafts and the sort switcher on the right */}
        <div className="flex min-h-[34px] shrink-0 items-center justify-between gap-2 pl-1">
          <span
            className="truncate text-[12.5px] text-muted-foreground"
            aria-live="polite"
          >
            {renderCount()}
          </span>

          <div className="flex shrink-0 items-center gap-2">
            {draftPostsExist ? (
              <HoverCard>
                <HoverCardTrigger asChild>
                  <button
                    ref={buttonRef}
                    onClick={handleFloatingButtonClick}
                    className="flex h-[30px] w-[30px] items-center justify-center rounded-[9px] border border-black/10 bg-secondary text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-glow dark:border-white/10"
                    aria-label="See draft posts"
                  >
                    <List className="h-4 w-4" />
                  </button>
                </HoverCardTrigger>
                <HoverCardContent side="bottom" className="px-1">
                  See draft posts
                </HoverCardContent>
              </HoverCard>
            ) : null}

            <SortSwitcher
              value={postSort}
              onChange={(sort) => changePostSort(sort, problemTitle)}
            />
          </div>
        </div>

        {showDraftPostsDropdown && (
          <div
            ref={dropdownRef}
            className="absolute right-0 top-[38px] z-[9] rounded-xl bg-background p-2"
          >
            <DraftPostDropdown
              draftPosts={draftPosts}
              isGettingDraftPostData={isGettingDraftPosts}
              draftPostError={DraftPostError}
              onDraftClick={handleDraftClick}
            />
          </div>
        )}

        <div className="relative min-h-0 flex-1">
          {isReordering ? (
            <div className="flex h-full w-full flex-col gap-1 overflow-hidden">
              {[1, 2, 3, 4].map((i) => (
                <PostCardSkeleton key={i} />
              ))}
            </div>
          ) : errorMessage ? (
            <div className="flex h-full w-full items-center justify-center px-6">
              <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-500">
                {errorMessage}
              </div>
            </div>
          ) : (
            <div
              ref={scrollContainerRef}
              className="h-full w-full overflow-y-auto"
            >
              <div className="flex flex-col gap-0.5 pb-3 pr-1">
                {displayPosts.length > 0 ? (
                  <>
                    {displayPosts.map((post) => (
                      <PostCard
                        key={post.id}
                        data={post}
                        sort={postSort}
                        onClick={() => handlePostCardClick(post.id)}
                        onCommentsClick={() => handlePostCardClick(post.id)}
                      />
                    ))}

                    {/* Watched by the infinite scroll observer */}
                    {hasNextPage && (
                      <div
                        ref={sentinelRef}
                        aria-hidden="true"
                        className="h-px"
                      />
                    )}

                    {isLoadingMore && (
                      <div
                        className="flex justify-center py-4"
                        role="status"
                        aria-label="Loading more posts"
                      >
                        <Loader2 className="h-5 w-5 animate-spin text-brand" />
                      </div>
                    )}

                    {!hasNextPage && (
                      <p className="pb-2 pt-3 text-center text-[12.5px] text-muted-foreground">
                        You&apos;ve reached the end
                      </p>
                    )}
                  </>
                ) : (
                  <div className="flex h-[320px] w-full flex-col items-center justify-center gap-2 text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-muted text-brand">
                      {isInSearchMode ? (
                        <SearchX className="h-5 w-5" />
                      ) : (
                        <MessageSquareText className="h-5 w-5" />
                      )}
                    </div>
                    <p className="text-sm font-semibold">
                      {isInSearchMode
                        ? "No posts match your search"
                        : "No posts yet"}
                    </p>
                    <p className="max-w-[260px] text-xs text-muted-foreground">
                      {isInSearchMode
                        ? "Try a different keyword or clear the search."
                        : "Be the first to share a solution."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <PostDialogBox
        isOpen={isPostDialogBoxOpen}
        onClose={handleDialogClose}
        draftId={selectedDraftId}
      />

      <AnimatePresence mode="wait">
        {isFullPostPanelOpen && (
          <FullPostPanel
            postId={selectedPostId}
            onClose={handleFullPostPanelClose}
          />
        )}
      </AnimatePresence>
    </>
  );
};

export default BottomSection;
