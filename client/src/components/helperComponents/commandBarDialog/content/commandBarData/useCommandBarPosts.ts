import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquareText } from "lucide-react";
import axios from "@/lib/axiosInstance";
import {
  getRecentlyViewedPosts,
  type RecentlyViewedPost,
} from "@/services/recentlyViewedPosts";
import type { CommandBarEntry } from "./commandBarTypes";

const API_URL = process.env.NEXT_PUBLIC_API_URL;
const SEARCH_DEBOUNCE_MS = 250;
const MAX_RESULTS = 5;

type SearchedPost = { id: number; title: string; problem: { title: string } };

type SearchResponse = {
  query: string;
  results: RecentlyViewedPost[];
  failed: boolean;
};

const EMPTY_RESPONSE: SearchResponse = {
  query: "",
  results: [],
  failed: false,
};

export function useCommandBarPosts(
  searchQuery: string,
  onNavigate: () => void,
) {
  const router = useRouter();
  const [response, setResponse] = useState<SearchResponse>(EMPTY_RESPONSE);
  const [recent, setRecent] = useState<RecentlyViewedPost[]>([]);
  const query = searchQuery.trim();

  useEffect(() => {
    setRecent(getRecentlyViewedPosts());
  }, []);

  useEffect(() => {
    if (!query) {
      setResponse(EMPTY_RESPONSE);
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      try {
        const { data } = await axios.get<{ data: SearchedPost[] }>(
          `${API_URL}/post/searchPosts`,
          { params: { query, limit: MAX_RESULTS }, signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        const results = data.data.map((post) => ({
          id: String(post.id),
          title: post.title,
          problemTitle: post.problem.title,
        }));
        setResponse({ query, results, failed: false });
      } catch {
        if (controller.signal.aborted) return;
        setResponse({ query, results: [], failed: true });
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  const isLoading = query !== "" && response.query !== query;

  const items = useMemo(() => {
    const posts = !query ? recent : isLoading ? [] : response.results;

    return posts.map(
      (post): CommandBarEntry => ({
        id: `post-${post.id}`,
        title: post.title,
        subtitle: post.problemTitle,
        icon: MessageSquareText,
        kind: "post",
        onSelect: () => {
          const params = new URLSearchParams({
            title: post.problemTitle,
            tab: "discussion",
            post: post.id,
          });
          router.push(`/problems/problem-detail?${params.toString()}`);
          onNavigate();
        },
      }),
    );
  }, [query, recent, isLoading, response.results, router, onNavigate]);

  return {
    items,
    isLoading,
    hasError: query !== "" && !isLoading && response.failed,
  };
}
