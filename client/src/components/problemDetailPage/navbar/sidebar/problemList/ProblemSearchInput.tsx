"use client";

// ─────────────────────────────────────────────────────────────
// ProblemSearchInput Component
// Title search box of the Problem List sidebar. Typing is debounced before
// it reaches the store, Esc or the X clears it, and the down arrow jumps
// into the list
// Place this file at: src/components/problemDetailPage/navbar/sidebar/problemList/ProblemSearchInput.tsx
// ─────────────────────────────────────────────────────────────

import React, { useEffect, useState, type RefObject } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { PROBLEM_LIST_SEARCH_DEBOUNCE_MS } from "@/constants/problemList";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useProblemListFilters } from "@/hooks/useProblemListFilters";

interface ProblemSearchInputProps {
  inputRef: RefObject<HTMLInputElement>;
}

const ProblemSearchInput: React.FC<ProblemSearchInputProps> = ({
  inputRef,
}) => {
  const { query, setQuery } = useProblemListFilters();

  // The input is driven by local state so typing never waits on the store
  const [searchValue, setSearchValue] = useState(query);
  const debouncedSearch = useDebouncedValue(
    searchValue,
    PROBLEM_LIST_SEARCH_DEBOUNCE_MS,
  );

  // The store (and the network) only hear about it once typing pauses
  useEffect(() => {
    setQuery(debouncedSearch);
  }, [debouncedSearch, setQuery]);

  // A query that differs from what we last sent did not come from typing
  // (Reset all): copy it into the input. A query equal to it is just our own
  // update coming back and must never overwrite what is being typed
  useEffect(() => {
    if (query !== debouncedSearch) setSearchValue(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const clearSearch = () => {
    setSearchValue("");
    setQuery("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      // Hand focus to the list: the row that is the tab stop, else the first
      const panel = e.currentTarget.closest("[data-problem-panel]");
      const row =
        panel?.querySelector<HTMLElement>('[data-problem-row][tabindex="0"]') ??
        panel?.querySelector<HTMLElement>("[data-problem-row]");

      if (row) {
        e.preventDefault();
        row.focus();
      }
    } else if (e.key === "Escape" && searchValue) {
      // The first Esc only clears the text; the sidebar closes on the next one
      e.preventDefault();
      clearSearch();
    }
  };

  return (
    <div className="relative min-w-0 flex-1">
      <Input
        ref={inputRef}
        type="search"
        data-problem-search=""
        value={searchValue}
        onChange={(e) => setSearchValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Search by title"
        aria-label="Search problems by title"
        autoComplete="off"
        className="w-full border border-white pr-9 outline-none ring-0 shadow-none focus:border-white focus:outline-none focus:ring-0 focus:ring-offset-0 focus-visible:border-white focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-cancel-button]:appearance-none"
      />
      {searchValue && (
        <button
          type="button"
          aria-label="Clear search"
          title="Clear search (Esc)"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            clearSearch();
            inputRef.current?.focus();
          }}
          className="absolute right-2 top-1/2 z-10 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full bg-transparent text-foreground/70 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};

export default ProblemSearchInput;
