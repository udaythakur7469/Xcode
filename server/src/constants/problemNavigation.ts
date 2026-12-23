// Limits and allowed values for the problem-detail page's Problem List
// sidebar (GET /problem/navigationList)

export const NAVIGATION_DEFAULT_LIMIT = 20;

// The client asks for "as many rows as are already loaded" when it refreshes
// the list in place (e.g. right after login), so this has to be comfortably
// larger than one page. Keep in sync with PROBLEM_LIST_MAX_REFRESH_LIMIT in
// client/src/constants/problemList.ts
export const NAVIGATION_MAX_LIMIT = 200;

export const NAVIGATION_DIFFICULTIES = ["easy", "medium", "hard"] as const;

export const NAVIGATION_STATUSES = ["solved", "attempted", "unsolved"] as const;
