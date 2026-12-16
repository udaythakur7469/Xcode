const KEY = "xcode_recently_viewed_posts";
const MAX_RECENT = 3;

export interface RecentlyViewedPost {
  id: string;
  title: string;
  problemTitle: string;
}

export function getRecentlyViewedPosts(): RecentlyViewedPost[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addRecentlyViewedPost(post: RecentlyViewedPost) {
  try {
    const others = getRecentlyViewedPosts().filter((p) => p.id !== post.id);
    localStorage.setItem(KEY, JSON.stringify([post, ...others].slice(0, MAX_RECENT)));
  } catch {
    // Storage unavailable: recent posts are optional
  }
}