import axios from "@/lib/axiosInstance";
import { isCancel } from "axios";
import { create } from "zustand";
import { useUserStore } from "@/features/userStore";
import {
  DEFAULT_PROBLEM_LIST_FILTERS,
  PROBLEM_LIST_MAX_REFRESH_LIMIT,
  PROBLEM_LIST_PAGE_SIZE,
} from "@/constants/problemList";
import {
  buildProblemListParams,
  fetchProblemList,
  getProblemListErrorMessage,
  readStoredProblemListFilters,
  writeStoredProblemListFilters,
} from "@/services/problemListService";
import type {
  ProblemDifficulty,
  ProblemListFilters,
  ProblemListItem,
  ProblemListSummary,
  ProblemStatusFilter,
} from "@/types/problemList";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export interface Problem {
  title: string;
  difficulty: "easy" | "medium" | "hard";
  acceptanceRate: number;
  solved: boolean;
}

interface ProblemDetails {
  id: number;
  title: string;
  description: string;
  difficulty: "easy" | "medium" | "hard";
  tags: string[];
  constraints: string[];
  examples: { input: string; output: string; explanation: string }[];
  testCases: { input: string; expectedOutput: string }[];
  likes?: number;
  dislikes?: number;
  userReaction?: "like" | "dislike" | null;
  hints: string[];
  problemStats?: {
    totalAttempts: number;
    totalSolved: number;
    acceptanceRate: number;
  };
}

interface EditorialData {
  id: number;
  bruteForce: string;
  bruteForceCode: string;
  better: string;
  betterCode: string;
  optimal: string;
  optimalCode: string;
  videoUrl: string;
}

interface TestCaseData {
  id: number;
  userInput: string;
  userExpectedOutput: string;
}

interface TestCases {
  message: string;
  testCases: TestCaseData[];
  count: number;
}

interface HintState {
  hints: string[];
  unlockedLevel: number;
  isLoadingHints: boolean;
  hintsError: string | null;
}

interface FetchHintsPayload {
  problemTitle: string;
  problemDescription: string;
  userCode: string;
  language: string;
}

interface UpdateUnlockPayload {
  problemTitle: string;
  language: string;
  unlockedLevel: number;
}

interface Problemdata {
  problem: ProblemDetails | null;
  problems: Problem[];
  searchResults: Problem[];
  editorial: null;
  testCases: TestCases | null;
  isLoading: boolean;
  isReacting: boolean;
  isLoadingTestCases: boolean;
  error: any | null;
  testCasesError: any | null;
  difficultyFilter: "easy" | "medium" | "hard" | null;
  statusFilter: "solved" | "unsolved" | null;
  tagsFilter: string[];
  pagination: {
    currentPage: number;
    totalPages: number | null;
    totalProblems: number | null;
  };
  hints: string[];
  unlockedLevel: number;
  isLoadingHints: boolean;
  hintsError: string | null;

  // Problem List sidebar (problem-detail page). Kept apart from the fields
  // the /problems page, command bar and analytics panel use (problems,
  // searchResults, the *Filter fields, pagination) so a filter or search
  // typed in the sidebar can never leak into those screens, and vice versa
  navQuery: string;
  navStatus: ProblemStatusFilter;
  navDifficulties: ProblemDifficulty[];
  navTags: string[];
  navItems: ProblemListItem[];
  navNextCursor: number | null;
  navHasNextPage: boolean;
  // Number of problems matching the current filters
  navTotal: number | null;
  // Solved / total across ALL problems. null for logged-out users
  navSummary: ProblemListSummary | null;
  navHasLoaded: boolean;
  // Loading a fresh list (first open or a filter change): rows are replaced
  // by skeleton rows
  navIsLoading: boolean;
  // Silent refetch of what is already on screen: rows stay visible
  navIsRefreshing: boolean;
  navIsFetchingMore: boolean;
  navError: string | null;
  // true when the failed request was a "load more", so Retry continues from
  // where the list stopped instead of starting over
  navErrorWhileLoadingMore: boolean;

  createProblem: (problem: ProblemDetails) => Promise<void>;
  getPaginatedProblems: (
    page: number,
    dateFrom?: string | null,
    dateTo?: string | null,
  ) => Promise<void>;
  searchProblems: (query: string) => Promise<void>;
  getRandomProblem: () => Promise<Pick<Problem, "title" | "difficulty">>;
  getProblemByTitle: (title: string) => Promise<ProblemDetails>;
  setDifficultyFilter: (difficulty: "easy" | "medium" | "hard" | null) => void;
  setStatusFilter: (status: "solved" | "unsolved" | null) => void;
  setTagsFilter: (tags: string[]) => void;
  getEditorialsByTitle: (title: string) => Promise<EditorialData>;
  getTestCasesByTitle: (title: string) => Promise<void>;
  reactToProblem: (title: string, action: "like" | "dislike") => Promise<any>;
  refreshProblemLikesAndDislikes: (title: string) => Promise<any>;
  applyRemoteProblemReaction: (payload: {
    problemId: number;
    likes: number;
    dislikes: number;
  }) => void;
  fetchAiHints: (payload: {
    problemTitle: string;
    problemDescription: string;
    userCode: string;
    language: string;
  }) => Promise<void>;
  updateUnlockLevel: (payload: {
    problemTitle: string;
    language: string;
    unlockedLevel: number;
  }) => Promise<void>;
  resetHints: () => void;

  // Problem List sidebar actions. Every filter change restarts the list
  // from the top
  setNavQuery: (query: string) => void;
  setNavStatus: (status: ProblemStatusFilter) => void;
  toggleNavDifficulty: (difficulty: ProblemDifficulty) => void;
  toggleNavTag: (tag: string) => void;
  resetNavFilters: () => void;
  loadNavFirstPage: () => Promise<void>;
  // Re-fetches exactly what is on screen and swaps it in place (sidebar
  // reopened, user logged in or out). Failures are silent: the list that is
  // already on screen is still perfectly usable
  refreshNavList: () => Promise<void>;
  loadMoreNavList: () => Promise<void>;
  retryNavList: () => Promise<void>;
}

// ── Problem List sidebar helpers ─────────────────────────────

const NAV_INITIAL_LIST_STATE = {
  navItems: [] as ProblemListItem[],
  navNextCursor: null as number | null,
  navHasNextPage: false,
  navTotal: null as number | null,
  navSummary: null as ProblemListSummary | null,
  navHasLoaded: false,
  navIsLoading: false,
  navIsRefreshing: false,
  navIsFetchingMore: false,
  navError: null as string | null,
  navErrorWhileLoadingMore: false,
};

const getInitialNavFilters = () => {
  const stored = readStoredProblemListFilters();

  return {
    navQuery: stored.query,
    navStatus: stored.status,
    navDifficulties: stored.difficulties,
    navTags: stored.tags,
  };
};

const pickNavFilters = (state: Problemdata): ProblemListFilters => ({
  query: state.navQuery,
  status: state.navStatus,
  difficulties: state.navDifficulties,
  tags: state.navTags,
});

const persistNavFilters = (state: Problemdata) =>
  writeStoredProblemListFilters(pickNavFilters(state));

// Only one sidebar list request is ever live. Starting a new one aborts the
// previous (typing quickly never leaves stale responses racing) and the id
// guards against a response that resolves after being replaced
let navInFlight: AbortController | null = null;
let navRequestId = 0;

const beginNavRequest = () => {
  navInFlight?.abort();
  navInFlight = new AbortController();
  navRequestId += 1;

  return { id: navRequestId, signal: navInFlight.signal };
};

export const useProblemStore = create<Problemdata>()((set, get) => ({
  problems: [],
  searchResults: [],
  problem: null,
  editorial: null,
  testCases: null,
  isLoading: true,
  isReacting: false,
  isLoadingTestCases: false,
  testCasesError: null,
  error: null,
  difficultyFilter: null,
  statusFilter: null,
  tagsFilter: [],
  pagination: {
    currentPage: 1,
    totalPages: null,
    totalProblems: null,
  },
  hints: [],
  unlockedLevel: 1,
  isLoadingHints: false,
  hintsError: null,

  ...NAV_INITIAL_LIST_STATE,
  ...getInitialNavFilters(),

  createProblem: async (createProblemData) => {
    set({ isLoading: true, error: null });
    try {
      const response = await axios.post(
        `${API_URL}/problem/createProblem`,
        createProblemData,
      );
      set({ isLoading: false, error: null, problem: response.data });
      console.log("Problem created:", response.data);
    } catch (error: any) {
      const errMsg = error.response?.data?.message || "Error creating problem";
      set({ error: errMsg, isLoading: false });
      throw error;
    }
  },

  setTagsFilter: (tags) => {
    set({ tagsFilter: tags });
    // Refetch problems with the new tags filter
    get().getPaginatedProblems(get().pagination.currentPage);
  },

  setDifficultyFilter: (difficulty) => {
    set({ difficultyFilter: difficulty });
    // Refetch problems with the new difficulty filter
    get().getPaginatedProblems(get().pagination.currentPage);
  },
  setStatusFilter: (status) => {
    set({ statusFilter: status });
    // Refetch problems with the new status filter
    get().getPaginatedProblems(get().pagination.currentPage);
  },

  getPaginatedProblems: async (
    page: number,
    dateFrom: string | null = null,
    dateTo: string | null = null,
  ) => {
    set({ isLoading: true, error: null });
    try {
      const params: Record<string, any> = {
        page,
        difficulty: get().difficultyFilter,
        status: get().statusFilter,
        tags: get().tagsFilter.join(","),
      };
      if (dateFrom) params.dateFrom = dateFrom;
      if (dateTo) params.dateTo = dateTo;
      const response = await axios.get(`${API_URL}/problem/getProblems`, {
        params,
      });

      set({
        isLoading: false,
        problems: response.data.data,
        pagination: {
          currentPage: page,
          totalPages: response.data.pagination.totalPages,
          totalProblems: response.data.pagination.totalProblems,
        },
      });
      console.log("Paginated problems fetched:", response.data.data);
    } catch (error: any) {
      const errMsg =
        error.response?.data?.message ||
        "An error occurred while fetching problems.";
      set({ error: errMsg, isLoading: false });
      throw new Error(errMsg);
    }
  },

  searchProblems: async (query) => {
    set({ isLoading: true, error: null });
    try {
      if (query.trim() === "") {
        set({ searchResults: [], isLoading: false });
        return;
      }
      const response = await axios.get(`${API_URL}/problem/searchProblems`, {
        params: { query },
      });
      set({ searchResults: response.data, isLoading: false });
    } catch (error: any) {
      const errMsg =
        error.response?.data?.message || "Failed to search problems";
      set({ error: errMsg, isLoading: false });
    }
  },

  getRandomProblem: async () => {
    const response = await axios.get(`${API_URL}/problem/randomProblem`);
    return response.data.data;
  },

  refreshProblemLikesAndDislikes: async (title: string) => {
    try {
      const response = await axios.get(
        `${API_URL}/problem/getProblemReactions`,
        {
          params: { title },
        },
      );

      // Get the current problem and update only the likes, dislikes and userReaction
      const currentProblem = get().problem;
      if (currentProblem && currentProblem.title === title) {
        set({
          problem: {
            ...currentProblem,
            likes: response.data.likes,
            dislikes: response.data.dislikes,
            userReaction: response.data.userReaction,
          },
        });
      }

      return response.data;
    } catch (error: any) {
      console.error("Error refreshing reactions:", error);
      throw new Error("Failed to refresh reactions");
    }
  },
  getProblemByTitle: async (title: string) => {
    set({ isLoading: true, error: null });
    try {
      // Fetch the problem details
      const response = await axios.get(`${API_URL}/problem/problemDetail`, {
        params: { title },
      });

      // Fetch the latest likes and dislikes separately
      let reactionData = { likes: 0, dislikes: 0, userReaction: null };
      try {
        const reactionResponse = await axios.get(
          `${API_URL}/problem/getProblemReactions`,
          {
            params: { title },
          },
        );
        reactionData = reactionResponse.data;
      } catch (reactionError) {
        console.error("Error fetching reactions:", reactionError);
        // Continue with default values if this fails
      }

      // Combine problem data with the latest reaction data
      const problemWithReactions = {
        ...response.data,
        likes: reactionData.likes,
        dislikes: reactionData.dislikes,
        userReaction: reactionData.userReaction,
      };

      set({ isLoading: false, error: null, problem: problemWithReactions });
      return problemWithReactions;
    } catch (error: any) {
      console.error("Error fetching problem:", error.response?.data);
      const errMsg =
        error.response?.data?.message ||
        "An error occurred while fetching the problem.";
      set({ error: errMsg, isLoading: false });
      throw new Error(errMsg);
    }
  },

  getEditorialsByTitle: async (title: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await axios.get(`${API_URL}/problem/getEditorials`, {
        params: { title }, // Send title as a query parameter
      });

      console.log("editorial", response.data);
      set({ isLoading: false, error: null, editorial: response.data });
      return response.data; // Return the problem details
    } catch (error: any) {
      console.error("Error fetching editorial:", error.response?.data); // Debug log
      const errMsg =
        error.response?.data?.message ||
        "An error occurred while fetching the editorial.";
      set({ error: errMsg, isLoading: false });
      throw new Error(errMsg);
    }
  },
  getTestCasesByTitle: async (title: string) => {
    set({ isLoadingTestCases: true, testCasesError: null });

    try {
      const response = await axios.get(`${API_URL}/problem/getTestCases`, {
        params: { title },
      });

      set({
        isLoadingTestCases: false,
        testCasesError: null,
        testCases: response.data,
      });

      return response.data;
    } catch (testCasesError: any) {
      console.error(
        "Error fetching test cases:",
        testCasesError.response?.data,
      ); // Debug log
      const errMsg =
        testCasesError.response?.data?.message ||
        "An error occurred while fetching the test cases.";
      set({ testCasesError: errMsg, isLoadingTestCases: false });
      throw new Error(errMsg);
    }
  },

  reactToProblem: async (title: string, action: "like" | "dislike") => {
    set({ error: null });

    const currentProblem = get().problem;

    // Nothing to update if problem isn't in the store yet
    if (!currentProblem || currentProblem.title !== title) return;

    // ── Step 1: Snapshot for rollback ──────────────────────────────────────
    const snapshot = currentProblem;

    // ── Step 2: Calculate optimistic state ────────────────────────────────
    const prevReaction = currentProblem.userReaction ?? null;
    const isSameAction = prevReaction === action;
    const isSwitch = prevReaction !== null && prevReaction !== action;

    // New userReaction: toggle off if same, switch/set otherwise
    const newReaction: "like" | "dislike" | null = isSameAction ? null : action;

    // Delta for likes
    let likesDelta = 0;
    if (action === "like") {
      likesDelta = isSameAction ? -1 : 1; // toggle off → -1, add/switch → +1
    } else if (isSwitch && prevReaction === "like") {
      likesDelta = -1; // switching away from like
    }

    // Delta for dislikes
    let dislikesDelta = 0;
    if (action === "dislike") {
      dislikesDelta = isSameAction ? -1 : 1; // toggle off → -1, add/switch → +1
    } else if (isSwitch && prevReaction === "dislike") {
      dislikesDelta = -1; // switching away from dislike
    }

    const currentLikes = currentProblem.likes ?? 0;
    const currentDislikes = currentProblem.dislikes ?? 0;

    // ── Step 3: Apply optimistic update ───────────────────────────────────
    set({
      problem: {
        ...currentProblem,
        likes: Math.max(0, currentLikes + likesDelta),
        dislikes: Math.max(0, currentDislikes + dislikesDelta),
        userReaction: newReaction,
      },
      isReacting: true,
    });

    // ── Step 4: Fire API call ──────────────────────────────────────────────
    try {
      const response = await axios.post(
        `${API_URL}/problem/reaction`,
        { action },
        { params: { title } },
      );

      // ── Step 5a: Reconcile with server truth ──────────────────────────
      const latestProblem = get().problem;
      if (latestProblem && latestProblem.title === title) {
        set({
          problem: {
            ...latestProblem,
            likes: response.data.likes,
            dislikes: response.data.dislikes,
            userReaction: response.data.message.includes("removed")
              ? null
              : action,
          },
          isReacting: false,
        });
      }

      return response.data;
    } catch (error: any) {
      // ── Step 5b: Roll back on failure ─────────────────────────────────
      const errMsg =
        error.response?.data?.message || "Error processing reaction";
      set({
        problem: snapshot,
        isReacting: false,
        error: errMsg,
      });
      throw error;
    }
  },

  applyRemoteProblemReaction: ({ problemId, likes, dislikes }) => {
    const currentProblem = get().problem;
    if (!currentProblem || currentProblem.id !== problemId) return;
    set({
      problem: { ...currentProblem, likes, dislikes },
    });
  },
  fetchAiHints: async (payload: FetchHintsPayload) => {
    const { problemTitle, problemDescription, userCode, language } = payload;
    set({ isLoadingHints: true, hintsError: null });
    try {
      const response = await axios.post(`${API_URL}/problem/getHints`, {
        problemTitle,
        problemDescription,
        userCode,
        language,
      });
      set({
        hints: response.data.hints as string[],
        unlockedLevel: response.data.unlockedLevel as number,
        isLoadingHints: false,
        hintsError: null,
      });
    } catch (error: any) {
      const errMsg =
        error.response?.data?.message || "Hints are temporarily unavailable.";
      set({ hintsError: errMsg, isLoadingHints: false });
    }
  },

  updateUnlockLevel: async (payload: UpdateUnlockPayload) => {
    const { problemTitle, language, unlockedLevel } = payload;
    set({ unlockedLevel });
    try {
      await axios.patch(`${API_URL}/problem/updateHintUnlock`, {
        problemTitle,
        language,
        unlockedLevel,
      });
    } catch (error) {
      console.error("Failed to persist hint unlock level", error);
    }
  },

  resetHints: () => {
    set({
      hints: [],
      unlockedLevel: 1,
      hintsError: null,
      isLoadingHints: false,
    });
  },

  // ── Problem List sidebar ───────────────────────────────────
  setNavQuery: (query) => {
    if (query === get().navQuery) return;

    set({ navQuery: query });
    persistNavFilters(get());
    void get().loadNavFirstPage();
  },

  setNavStatus: (status) => {
    if (status === get().navStatus) return;

    set({ navStatus: status });
    persistNavFilters(get());
    void get().loadNavFirstPage();
  },

  toggleNavDifficulty: (difficulty) => {
    const current = get().navDifficulties;

    set({
      navDifficulties: current.includes(difficulty)
        ? current.filter((item) => item !== difficulty)
        : [...current, difficulty],
    });
    persistNavFilters(get());
    void get().loadNavFirstPage();
  },

  toggleNavTag: (tag) => {
    const current = get().navTags;

    set({
      navTags: current.includes(tag)
        ? current.filter((item) => item !== tag)
        : [...current, tag],
    });
    persistNavFilters(get());
    void get().loadNavFirstPage();
  },

  resetNavFilters: () => {
    set({
      navQuery: DEFAULT_PROBLEM_LIST_FILTERS.query,
      navStatus: DEFAULT_PROBLEM_LIST_FILTERS.status,
      navDifficulties: [],
      navTags: [],
    });
    persistNavFilters(get());
    void get().loadNavFirstPage();
  },

  loadNavFirstPage: async () => {
    const { id, signal } = beginNavRequest();
    const isAuthenticated = useUserStore.getState().isUserAuthenticated;

    set({
      navItems: [],
      navNextCursor: null,
      navHasNextPage: false,
      navIsLoading: true,
      navIsRefreshing: false,
      navIsFetchingMore: false,
      navError: null,
      navErrorWhileLoadingMore: false,
    });

    try {
      const result = await fetchProblemList(
        buildProblemListParams(pickNavFilters(get()), isAuthenticated, {
          limit: PROBLEM_LIST_PAGE_SIZE,
        }),
        signal,
      );
      if (id !== navRequestId) return;

      set({
        navItems: result.data,
        navNextCursor: result.pagination.nextCursor,
        navHasNextPage: result.pagination.hasNextPage,
        navTotal: result.pagination.total,
        navSummary: result.summary,
        navHasLoaded: true,
        navIsLoading: false,
      });
    } catch (error) {
      if (isCancel(error) || id !== navRequestId) return;

      set({ navIsLoading: false, navError: getProblemListErrorMessage(error) });
    }
  },

  refreshNavList: async () => {
    if (!get().navHasLoaded) {
      await get().loadNavFirstPage();
      return;
    }

    const { id, signal } = beginNavRequest();
    const isAuthenticated = useUserStore.getState().isUserAuthenticated;
    const limit = Math.min(
      Math.max(get().navItems.length, PROBLEM_LIST_PAGE_SIZE),
      PROBLEM_LIST_MAX_REFRESH_LIMIT,
    );

    set({ navIsRefreshing: true, navIsFetchingMore: false, navError: null });

    try {
      const result = await fetchProblemList(
        buildProblemListParams(pickNavFilters(get()), isAuthenticated, {
          limit,
        }),
        signal,
      );
      if (id !== navRequestId) return;

      set({
        navItems: result.data,
        navNextCursor: result.pagination.nextCursor,
        navHasNextPage: result.pagination.hasNextPage,
        navTotal: result.pagination.total,
        navSummary: result.summary,
        navIsRefreshing: false,
      });
    } catch (error) {
      if (isCancel(error) || id !== navRequestId) return;

      set({ navIsRefreshing: false });
    }
  },

  loadMoreNavList: async () => {
    const state = get();

    // After a failed page the user has to press Retry, otherwise the scroll
    // would keep hammering a failing endpoint
    if (
      !state.navHasNextPage ||
      state.navNextCursor == null ||
      state.navIsLoading ||
      state.navIsRefreshing ||
      state.navIsFetchingMore ||
      state.navError
    ) {
      return;
    }

    const { id, signal } = beginNavRequest();
    const isAuthenticated = useUserStore.getState().isUserAuthenticated;

    set({ navIsFetchingMore: true });

    try {
      const result = await fetchProblemList(
        buildProblemListParams(pickNavFilters(state), isAuthenticated, {
          limit: PROBLEM_LIST_PAGE_SIZE,
          cursor: state.navNextCursor,
        }),
        signal,
      );
      if (id !== navRequestId) return;

      set((current) => {
        const knownIds = new Set(current.navItems.map((item) => item.id));

        return {
          navItems: [
            ...current.navItems,
            ...result.data.filter((item) => !knownIds.has(item.id)),
          ],
          navNextCursor: result.pagination.nextCursor,
          navHasNextPage: result.pagination.hasNextPage,
          navIsFetchingMore: false,
        };
      });
    } catch (error) {
      if (isCancel(error) || id !== navRequestId) return;

      set({
        navIsFetchingMore: false,
        navError: getProblemListErrorMessage(error),
        navErrorWhileLoadingMore: true,
      });
    }
  },

  retryNavList: async () => {
    if (get().navErrorWhileLoadingMore) {
      set({ navError: null, navErrorWhileLoadingMore: false });
      await get().loadMoreNavList();
    } else {
      await get().loadNavFirstPage();
    }
  },
}));
