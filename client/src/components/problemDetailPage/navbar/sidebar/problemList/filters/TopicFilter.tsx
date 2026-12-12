"use client";

// ─────────────────────────────────────────────────────────────
// TopicFilter Component
// One chip per topic tag (any combination, a problem matches if it has
// at least one of the selected topics)
// Place this file at: src/components/problemDetailPage/navbar/sidebar/problemList/filters/TopicFilter.tsx
// ─────────────────────────────────────────────────────────────

import React from "react";
import FilterChip from "./FilterChip";
import { topicTags } from "@/components/landingPage/landingPageData/data";
import { useProblemListFilters } from "@/hooks/useProblemListFilters";

const TopicFilter: React.FC = () => {
  const { tags, toggleTag } = useProblemListFilters();

  return (
    <div className="flex flex-wrap gap-1.5">
      {topicTags.map((tag) => (
        <FilterChip
          key={tag}
          label={tag}
          isSelected={tags.includes(tag)}
          onClick={() => toggleTag(tag)}
        />
      ))}
    </div>
  );
};

export default TopicFilter;
