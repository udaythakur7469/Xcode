"use client";

// ─────────────────────────────────────────────────────────────
// ProblemListBody Component
// The scrollable part of the Problem List sidebar: result count, rows,
// skeleton rows while loading, and the error / empty / end-of-list
// states. Pages load as you scroll; arrow keys move between rows
// Place this file at: src/components/problemDetailPage/navbar/sidebar/problemList/ProblemListBody.tsx
// ─────────────────────────────────────────────────────────────

import React, { useCallback, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useShallow } from "zustand/react/shallow";
import {
  PROBLEM_LIST_LOAD_MORE_SKELETON_ROWS,
  PROBLEM_LIST_PAGE_SIZE,
} from "@/constants/problemList";
import { useProblemStore } from "@/features/problemStore";
import { useUserStore } from "@/features/userStore";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { useProblemListKeyboardNav } from "@/hooks/useProblemListKeyboardNav";
import { useProblemListLifecycle } from "@/hooks/useProblemListLifecycle";
import { useScrollToCurrentProblem } from "@/hooks/useScrollToCurrentProblem";
import { getProblemDetailUrl } from "@/services/problemUrlService";
import type { ProblemListItem, ProblemListLayout } from "@/types/problemList";
import ProblemListErrorState from "./ProblemListErrorState";
import ProblemListResultCount from "./ProblemListResultCount";
import ProblemListRow from "./ProblemListRow";
import ProblemListRowSkeleton from "./ProblemListRowSkeleton";

interface ProblemListBodyProps {
  layout: ProblemListLayout;
  onClose: () => void;
}

const ProblemListBody: React.FC<ProblemListBodyProps> = ({
  layout,
  onClose,
}) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentTitle = searchParams.get("title");

  const isAuthenticated = useUserStore((s) => s.isUserAuthenticated);
  const {
    items,
    hasNextPage,
    total,
    hasLoaded,
    isLoading,
    isRefreshing,
    isFetchingMore,
    error,
    loadMore,
    retry,
  } = useProblemStore(
    useShallow((s) => ({
      items: s.navItems,
      hasNextPage: s.navHasNextPage,
      total: s.navTotal,
      hasLoaded: s.navHasLoaded,
      isLoading: s.navIsLoading,
      isRefreshing: s.navIsRefreshing,
      isFetchingMore: s.navIsFetchingMore,
      error: s.navError,
      loadMore: s.loadMoreNavList,
      retry: s.retryNavList,
    })),
  );

  const { isStatusRevealed } = useProblemListLifecycle();

  const scrollRef = useRef<HTMLDivElement>(null);

  const handleSelect = useCallback(
    (item: ProblemListItem) => {
      if (item.title !== currentTitle) {
        router.push(getProblemDetailUrl(item.title));
      }
      onClose();
    },
    [currentTitle, router, onClose],
  );

  const { handleKeyDown, handleRowFocus, getRowTabIndex } =
    useProblemListKeyboardNav({
      items,
      currentTitle,
      scrollRef,
      onSelect: handleSelect,
      onLoadMore: loadMore,
    });

  useScrollToCurrentProblem(scrollRef, items, isLoading);

  // The observer reconnects whenever this flips, so a page that still
  // doesn't fill the sidebar triggers the next one on its own
  const canLoadMore =
    hasNextPage && !isLoading && !isRefreshing && !isFetchingMore && !error;
  const sentinelRef = useInfiniteScroll(canLoadMore, loadMore, scrollRef);

  const hasFailedFirstLoad = !!error && items.length === 0 && !isLoading;
  const isEmpty = hasLoaded && !isLoading && !error && items.length === 0;

  const renderSkeletonRows = (count: number) =>
    Array.from({ length: count }, (_, index) => (
      <ProblemListRowSkeleton
        key={index}
        index={index}
        layout={layout}
        showStatus={isAuthenticated}
      />
    ));

  return (
    <>
      <ProblemListResultCount
        loadedCount={items.length}
        total={total}
        isLoading={isLoading}
        hasLoaded={hasLoaded}
        hasFailed={hasFailedFirstLoad}
      />

      <div
        ref={scrollRef}
        data-problem-list=""
        aria-busy={isLoading || isRefreshing}
        onKeyDown={handleKeyDown}
        className="relative min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {isLoading ? (
          renderSkeletonRows(PROBLEM_LIST_PAGE_SIZE)
        ) : hasFailedFirstLoad ? (
          <ProblemListErrorState
            message="Couldn't load problems."
            onRetry={retry}
          />
        ) : isEmpty ? (
          <div className="px-6 py-10 text-center text-sm text-muted-foreground">
            No problems match these filters.
          </div>
        ) : (
          <>
            <div role="listbox" aria-label="Problems">
              {items.map((item) => (
                <ProblemListRow
                  key={item.id}
                  item={item}
                  layout={layout}
                  isCurrent={item.title === currentTitle}
                  showStatus={isAuthenticated}
                  shouldRevealStatus={isStatusRevealed}
                  tabIndex={getRowTabIndex(item.id)}
                  onSelect={handleSelect}
                  onFocus={handleRowFocus}
                />
              ))}
            </div>

            {error ? (
              <ProblemListErrorState
                message="Couldn't load more problems."
                onRetry={retry}
                isCompact
              />
            ) : isFetchingMore ? (
              renderSkeletonRows(PROBLEM_LIST_LOAD_MORE_SKELETON_ROWS)
            ) : !hasNextPage ? (
              <div className="px-6 py-5 text-center text-xs text-muted-foreground">
                You&apos;ve reached the end
              </div>
            ) : null}
          </>
        )}

        {/* Always rendered, so the observer never waits for it to mount */}
        <div ref={sentinelRef} aria-hidden="true" className="h-px" />
      </div>
    </>
  );
};

export default ProblemListBody;
