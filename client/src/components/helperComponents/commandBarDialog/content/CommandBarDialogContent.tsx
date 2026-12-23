"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { useUserStore } from "@/features/userStore";
import type { CommandBarGroup } from "./commandBarData/commandBarTypes";
import { useCommandBarNavItems } from "./commandBarData/useCommandBarNavItems";
import { useCommandBarAuthItems } from "./commandBarData/useCommandBarAuthItems";
import { useCommandBarQuickActions } from "./commandBarData/useCommandBarQuickActions";
import { useCommandBarProblemSearch } from "./commandBarData/useCommandBarProblemSearch";
import { useCommandBarRecentlyViewed } from "./commandBarData/useCommandBarRecentlyViewed";
import { useCommandBarPosts } from "./commandBarData/useCommandBarPosts";
import { useCommandBarNotes } from "./commandBarData/useCommandBarNotes";
import { useCommandBarKeyboardNav } from "./useCommandBarKeyboardNav";
import CommandBarSection from "./commandBarSection/CommandBarSection";
import CommandBarEmptyState from "./commandBarSection/CommandBarEmptyState";
import CommandBarLoadingState from "./commandBarSection/CommandBarLoadingState";

type CommandBarDialogContentProps = {
  onClose: () => void;
  onOpenLogin: () => void;
  onOpenSignup: () => void;
  onOpenLogout: () => void;
  onOpenAIChat: () => void;
  searchQuery?: string;
};

function matchesSearch(searchQuery: string, title: string, subtitle: string) {
  const query = searchQuery.toLowerCase().trim();
  if (!query) return true;
  return (
    title.toLowerCase().includes(query) ||
    subtitle.toLowerCase().includes(query)
  );
}

const CommandBarDialogContent: React.FC<CommandBarDialogContentProps> = ({
  onClose,
  onOpenLogin,
  onOpenSignup,
  onOpenLogout,
  onOpenAIChat,
  searchQuery = "",
}) => {
  const router = useRouter();
  const { userData } = useUserStore();

  const navItems = useCommandBarNavItems(onClose);

  const authItems = useCommandBarAuthItems({
    onNavigateToAccount: () => {
      const accountLink = userData?.name
        ? `/account/${userData.name}`
        : "/account";
      router.push(accountLink);
      onClose();
    },
    onOpenLogin: () => {
      onClose();
      onOpenLogin();
    },
    onOpenSignup: () => {
      onClose();
      onOpenSignup();
    },
    onOpenLogout: () => {
      onClose();
      onOpenLogout();
    },
  });

  const quickActionItems = useCommandBarQuickActions({
    onNavigate: onClose,
    onOpenAIChat: () => {
      onClose();
      onOpenAIChat();
    },
  });

  const {
    items: problemResults,
    isLoading: isLoadingProblems,
    hasError: hasSearchError,
  } = useCommandBarProblemSearch(searchQuery, onClose);
  const recentlyViewedItems = useCommandBarRecentlyViewed(onClose);
  const {
    items: postItems,
    isLoading: isLoadingPosts,
    hasError: hasPostError,
  } = useCommandBarPosts(searchQuery, onClose);
  const { items: noteItems, isLoading: isLoadingNotes } = useCommandBarNotes(
    searchQuery,
    onClose,
  );

  const isSearching = searchQuery.trim().length > 0;

  // Commands are local and show at once. Problems, notes and posts wait for
  // every source, then appear together under the single loader. On the
  // default view notes slot in quietly.
  const isLoading =
    isSearching && (isLoadingProblems || isLoadingPosts || isLoadingNotes);
  const hasError = hasSearchError || hasPostError;

  const groups: CommandBarGroup[] = useMemo(() => {
    const filteredNav = navItems.filter((e) =>
      matchesSearch(searchQuery, e.title, e.subtitle),
    );
    const filteredAuth = authItems.filter((e) =>
      matchesSearch(searchQuery, e.title, e.subtitle),
    );
    const filteredQuick = quickActionItems.filter((e) =>
      matchesSearch(searchQuery, e.title, e.subtitle),
    );

    const result: CommandBarGroup[] = [
      { label: "Navigate", items: filteredNav },
      { label: "Account", items: filteredAuth },
      { label: "Quick Actions", items: filteredQuick },
    ];

    if (isSearching) {
      if (isLoading) return result.filter((group) => group.items.length > 0);

      result.push(
        { label: `Problems matching "${searchQuery}"`, items: problemResults },
        { label: `Sticky Notes matching "${searchQuery}"`, items: noteItems },
        { label: `Posts matching "${searchQuery}"`, items: postItems },
      );
    } else {
      result.push(
        { label: "Recently Viewed Problems", items: recentlyViewedItems },
        { label: "Recent Sticky Notes", items: noteItems },
        { label: "Recently Viewed Posts", items: postItems },
      );
    }

    return result.filter((group) => group.items.length > 0);
  }, [
    navItems,
    authItems,
    quickActionItems,
    problemResults,
    recentlyViewedItems,
    noteItems,
    postItems,
    isSearching,
    isLoading,
    searchQuery,
  ]);

  const flatEntries = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const { selectedIndex, setSelectedIndex } =
    useCommandBarKeyboardNav(flatEntries);

  const itemRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  const registerItemRef = (index: number, el: HTMLDivElement | null) => {
    if (el) {
      itemRefs.current.set(index, el);
    } else {
      itemRefs.current.delete(index);
    }
  };

  useEffect(() => {
    const selectedEl = itemRefs.current.get(selectedIndex);
    selectedEl?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selectedIndex]);

  // One loader below the commands while the other sources are loading
  if (flatEntries.length === 0 && !isLoading && !hasError) {
    return <CommandBarEmptyState searchQuery={searchQuery} />;
  }

  let runningIndex = 0;

  return (
    <div>
      {groups.map((group) => {
        const startIndex = runningIndex;
        runningIndex += group.items.length;
        return (
          <CommandBarSection
            key={group.label}
            group={group}
            startIndex={startIndex}
            totalCount={flatEntries.length}
            selectedIndex={selectedIndex}
            setSelectedIndex={setSelectedIndex}
            registerItemRef={registerItemRef}
          />
        );
      })}
      {isLoading && <CommandBarLoadingState />}
      {hasError && !isLoading && (
        <p
          role="alert"
          className="py-6 text-center text-sm text-muted-foreground"
        >
          Some results couldn&apos;t be loaded. Edit your search to try again.
        </p>
      )}
    </div>
  );
};

export default CommandBarDialogContent;