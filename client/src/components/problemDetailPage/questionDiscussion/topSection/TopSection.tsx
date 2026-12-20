"use client";

import { Input } from "@/components/ui/input";
import { usePostStore } from "@/features/postStore";
import { Search, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import React, { useEffect, useState } from "react";

type TopSectionProps = {};

const TopSection: React.FC<TopSectionProps> = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const { searchPosts, isSearchingPosts } = usePostStore();
  // The search stays inside the discussion of the problem that is open
  const problemTitle = useSearchParams().get("title") ?? undefined;

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);
  };

  const handleClear = () => {
    setSearchQuery("");
    usePostStore.setState({
      searchResults: null,
      searchPagination: null,
      activeSearchQuery: null,
    });
  };

  // Effect to trigger search when query changes
  useEffect(() => {
    if (searchQuery.trim()) {
      const timeoutId = setTimeout(() => {
        searchPosts(searchQuery.trim(), problemTitle);
      }, 500); // Simple debounce

      return () => clearTimeout(timeoutId);
    } else {
      // When search query becomes empty, clear search results
      usePostStore.setState({
        searchResults: null,
        searchPagination: null,
        activeSearchQuery: null,
      });
    }
  }, [searchQuery, searchPosts, problemTitle]);

  return (
    <div className="relative w-full">
      {/* Search Icon */}
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

      {/* Input Field */}
      <Input
        className="h-10 w-full rounded-xl border-black/10 dark:border-white/10 bg-secondary pl-10 pr-10 text-sm placeholder:text-muted-foreground focus-visible:border-brand focus-visible:ring-0 focus-visible:ring-offset-0"
        placeholder="Search posts"
        aria-label="Search posts"
        value={searchQuery}
        onChange={handleSearch}
        disabled={isSearchingPosts}
      />

      {/* Clear (X) button — only shown when there is text in the search bar */}
      {searchQuery && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
export default TopSection;
