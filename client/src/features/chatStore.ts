import axios from "axios";
import { create } from "zustand";

const API_URL = process.env.NEXT_PUBLIC_API_URL;
const CHAT_PAGE_SIZE = 10;

axios.defaults.withCredentials = true;

// ─────────────────────────────────────────────────────────────────────────────
// localStorage helpers — input draft persistence per chatId
// ─────────────────────────────────────────────────────────────────────────────

const LS_PREFIX = "nova_input_draft_";

function lsGetDraft(chatId: string): string {
  try {
    return localStorage.getItem(LS_PREFIX + chatId) ?? "";
  } catch {
    return "";
  }
}
function lsSetDraft(chatId: string, text: string) {
  try {
    text
      ? localStorage.setItem(LS_PREFIX + chatId, text)
      : localStorage.removeItem(LS_PREFIX + chatId);
  } catch {}
}
function lsRemoveDraft(chatId: string) {
  try {
    localStorage.removeItem(LS_PREFIX + chatId);
  } catch {}
}

const fetchUserChatPage = (cursor: string | null = null) =>
  axios.get<ChatListPageResponse>(`${API_URL}/chat/getUserChats`, {
    params: {
      limit: CHAT_PAGE_SIZE,
      ...(cursor ? { cursor } : {}),
    },
  });

const mergeChatListItems = (
  current: ChatListItem[],
  incoming: ChatListItem[],
): ChatListItem[] => {
  const chatsById = new Map(current.map((chat) => [chat.id, chat]));
  incoming.forEach((chat) => chatsById.set(chat.id, chat));
  return Array.from(chatsById.values());
};

const getChatListErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error instanceof Error ? error.message : fallback;
};

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type MessageStatus =
  | "sent"
  | "sending"
  | "thinking"
  | "error"
  | "aborted";
export type MessageRole = "user" | "assistant";
export type MessageFeedback = "LIKE" | "DISLIKE" | null;
export type AiModel = "chatgpt" | "claude" | "gemini";

export interface MessageNode {
  id: string;
  chatId: string;
  parentId: string | null;
  text: string;
  role: MessageRole;
  status: MessageStatus;
  aiModel: string | null;
  feedback: MessageFeedback;
  createdAt: string;
  updatedAt: string;
  // Set on optimistic nodes and carried to the server node, so React keeps
  // the same element (and does not replay its entry animation).
  clientKey?: string;
}

export interface ChatListItem {
  id: string;
  title: string;
  clientKey?: string;
  pinned?: boolean;
}

export interface SharedLink {
  id: string;
  title: string;
  createdAt: string;
  expiresAt: string | null;
}

interface ChatListPageResponse {
  chats: ChatListItem[];
  archivedCount?: number;
  pagination: {
    hasMore: boolean;
    nextCursor: string | null;
    limit: number;
  };
}

export interface EditingState {
  chatId: string;
  messageId: string;
}

// ── Chat Search (Text Search + Node Search) ─────────────────────────────────

export type SearchScope = "chat" | "all";
export type SearchPanelType = "text" | "node" | null;

export interface SearchResult {
  messageId: string;
  chatId: string;
  chatTitle: string;
  role: MessageRole;
  snippet: string;
  matchStart: number | null;
  matchEnd: number | null;
  // Every matched word inside `snippet` as [start, end) offsets — fuzzy
  // search can match several words (and near-misses), not one phrase.
  highlights: Array<[number, number]>;
  score?: number;
  createdAt: string;
}

// Set by revealMessage; consumed by ChatMessageList, which scrolls the
// target bubble into view (instead of snapping to the bottom) and flashes it.
export interface RevealTarget {
  chatId: string;
  messageId: string;
  nonce: number;
}

// Per-chat cached tree data
interface ChatTreeCache {
  nodeMap: Record<string, MessageNode>;
  activePath: string[];
}

export interface SnapshotMessage {
  id: string;
  ChatId: string;
  parentId: string | null;
  text: string;
  role: "user" | "assistant";
  status: "sent" | "aborted";
  aiModel: string | null;
  feedback: "LIKE" | "DISLIKE" | null;
  createdAt: string;
  updatedAt: string;
}

export interface SharedChatData {
  id: string;
  title: string;
  messages: SnapshotMessage[];
  createdAt: string;
}

interface ChatState {
  // ── View ─────────────────────────────────────────────────────────────────
  activeChatId: string | null;
  aiModel: AiModel;

  // ── Tree data ─────────────────────────────────────────────────────────────
  chatCache: Record<string, ChatTreeCache>;

  // Derived: active chat's nodeMap and activePath, kept in sync with chatCache
  nodeMap: Record<string, MessageNode>;
  activePath: string[];

  // ── Polling ───────────────────────────────────────────────────────────────
  activePollingSessions: Map<string, string>; // messageId → chatId

  // ── Active-path generating state ──────────────────────────────────────────
  // True when a thinking message exists on the current activePath.
  // Drives ChatInput Stop vs Send button.
  isActivePathGenerating: boolean;
  activePathThinkingMessageId: string | null;

  // ── Guards ────────────────────────────────────────────────────────────────
  deletedChatIds: Set<string>;

  // ── Chats list ────────────────────────────────────────────────────────────
  userChats: ChatListItem[];
  allUserChats: ChatListItem[];
  nextUserChatsCursor: string | null;
  hasMoreUserChats: boolean;
  isLoadingMoreUserChats: boolean;
  isLoadingAllUserChats: boolean;
  hasLoadedAllUserChats: boolean;
  userChatsPageError: string | null;
  isLoadingUserChats: boolean;
  UserChatsError: string | null;

  // ── Loading / error flags ─────────────────────────────────────────────────
  isCreatingChat: boolean;
  isDeletingChat: boolean;
  isSendingMessage: boolean;
  isGettingChatMessages: boolean;
  chatCreationError: string | null;
  chatDeletionError: string | null;
  messageSendingError: string | null;
  chatMessagesError: string | null;

  // ── Draft & edit state ────────────────────────────────────────────────────
  inputDrafts: Record<string, string>;
  editingState: EditingState | null;

  // ── Problem context ───────────────────────────────────────────────────────
  problemTitle: string | null;

  // ── Shared chat state ─────────────────────────────────────────────────────
  sharedChatData: SharedChatData | null;
  isSharingChat: boolean;
  isLoadingSharedChat: boolean;
  sharedChatError: string | null;
  isForking: boolean;

  isSendingChatEmail: boolean;
  chatEmailError: string | null;

  // ── Actions ───────────────────────────────────────────────────────────────
  setAiModel: (model: AiModel) => void;
  setProblemTitle: (title: string | null) => void;
  setActiveChatId: (chatId: string | null) => void;

  setInputDraft: (chatId: string, text: string) => void;
  clearInputDraft: (chatId: string) => void;
  getInputDraft: (chatId: string) => string;

  setEditingState: (state: EditingState | null) => void;

  createChat: () => Promise<string | null>;
  renameChat: (chatId: string, title: string) => Promise<void>;
  deleteChat: (chatId: string) => Promise<void>;
  loadMoreUserChats: () => Promise<void>;
  getAllUserChats: () => Promise<void>;

  sendMessage: (chatId: string, message: string) => Promise<void>;

  createEditBranch: (
    chatId: string,
    sourceUserMessageId: string,
    newText: string,
  ) => Promise<void>;

  createRegenerateBranch: (
    chatId: string,
    userMessageId: string,
  ) => Promise<void>;

  navigateBranch: (chatId: string, targetMessageId: string) => Promise<void>;

  // Shared reveal primitive for Text Search and Node Search: given a
  // messageId (possibly off the current activePath, possibly in a
  // different chat entirely), loads that chat's data if not already
  // cached, switches to it if needed, and rebuilds activePath through
  // the target node via the existing navigateBranch logic. Returns the
  // messageId on success so the UI can scroll to and flash-highlight it,
  // or null if the message couldn't be resolved.
  revealMessage: (chatId: string, messageId: string) => Promise<string | null>;
  revealTarget: RevealTarget | null;
  clearRevealTarget: (nonce?: number) => void;

  // ── Chat Search state (Text Search + Node Search panels) ──────────────────
  activePanel: SearchPanelType;

  textQuery: string;
  textScope: SearchScope;
  textResults: SearchResult[];
  textNextCursor: string | null;
  isSearchingText: boolean;
  textSearchError: string | null;

  nodeScope: SearchScope;
  // The chat that was active when Node Search was opened — the "My Chats"
  // root reveals this chat, and it's always ordered as the first child in
  // All Chats mode.
  nodeGraphOpenedFromChatId: string | null;
  // Which chat IDs have had their tree fetched for All Chats mode (lazy,
  // loaded only once each chat's node scrolls into view).
  loadedChatTreeIds: Set<string>;
  graphZoom: number;

  // In-graph text search (Ctrl+F while Node Search is open)
  graphSearchOpen: boolean;
  graphSearchQuery: string;

  openTextSearch: (scope?: SearchScope) => void;
  openNodeSearch: (activeChatId: string | null) => void;
  closeSearchPanel: () => void;

  setTextQuery: (query: string) => void;
  setTextScope: (scope: SearchScope) => void;
  runTextSearch: (opts?: { append?: boolean }) => Promise<void>;

  setNodeScope: (scope: SearchScope) => void;
  markChatTreeLoaded: (chatId: string) => void;
  setGraphZoom: (zoom: number) => void;

  openGraphSearch: () => void;
  closeGraphSearch: () => void;
  setGraphSearchQuery: (query: string) => void;

  setFeedback: (messageId: string, feedback: MessageFeedback) => Promise<void>;

  getChatMessages: (chatId: string) => Promise<void>;
  getUserChats: () => Promise<void>;
  moveChatToTop: (chatId: string) => void;

  abortActiveGeneration: () => Promise<void>;
  highlightChatId: string | null;
  archivedChats: ChatListItem[];
  archivedCount: number;
  archivedCursor: string | null;
  archivedById: Record<string, boolean>;
  getArchivedChats: (more?: boolean) => Promise<void>;
  setChatPinned: (chatId: string, pinned: boolean) => Promise<void>;
  setChatArchived: (chatId: string, archived: boolean) => Promise<void>;
  getSharedLinks: () => Promise<SharedLink[]>;
  revokeSharedLink: (shareId: string) => Promise<void>;
  exportChat: (chatId: string, title: string) => Promise<void>;
  highlightChat: (chatId: string) => void;
  retrySend: (chatId: string, failedMessageId: string) => Promise<void>;

  resetStore: () => void;

  shareChat: (chatId: string) => Promise<string | null>;
  getSharedChat: (shareId: string) => Promise<void>;
  forkSharedChat: (shareId: string) => Promise<string | null>;
  clearSharedChat: () => void;

  sendChatEmail: (payload: {
    chatId: string;
    recipientEmail: string;
    shareUrl: string;
  }) => Promise<void>;
}

// ─────────────────────────────────────────────────────────────────────────────
// Store
// ─────────────────────────────────────────────────────────────────────────────

// Debounce timer for live text search — module-level since it must survive
// across individual setTextQuery calls, not be reset per-call.
// Remembered "This Chat / All Chats" tab for each search panel. Persisted so
// it survives closing the panel, closing the dialog and page reloads.
const SCOPE_LS = { text: "chatSearch:textScope", node: "chatSearch:nodeScope" } as const;
const loadScope = (key: keyof typeof SCOPE_LS): SearchScope => {
  try {
    return localStorage.getItem(SCOPE_LS[key]) === "all" ? "all" : "chat";
  } catch {
    return "chat";
  }
};
const saveScope = (key: keyof typeof SCOPE_LS, scope: SearchScope) => {
  try {
    localStorage.setItem(SCOPE_LS[key], scope);
  } catch {
    /* storage unavailable — remembering is best-effort */
  }
};

let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
// Monotonic id so a slow, older search response can never overwrite a newer one.
let searchRequestSeq = 0;
let revealNonce = 0;

// Placeholder ids the user stopped before the server returned a real id
const pendingAborts = new Set<string>();

const persistAbort = async (messageId: string) => {
  try {
    await axios.post(`${API_URL}/chat/abortMessage`, null, {
      params: { messageId },
    });
  } catch (err) {
    console.error("Failed to persist abort on server:", err);
  }
};

type Tree = { nodeMap: Record<string, MessageNode>; activePath: string[] };

// Marker: drop the cached tree so it is fetched again when the chat is reopened
const RELOAD = null;

// Applies a change to one chat, whether or not it is the one on screen
const patchChat = (
  state: ChatState,
  chatId: string,
  change: ((nodeMap: Tree["nodeMap"], activePath: string[]) => Tree) | null,
): Partial<ChatState> => {
  const chatCache = { ...state.chatCache };
  if (!change) {
    delete chatCache[chatId];
    return { chatCache };
  }
  const isActive = state.activeChatId === chatId;
  const source = isActive ? state : chatCache[chatId];
  if (!source) return {};
  const next = change({ ...source.nodeMap }, [...source.activePath]);
  chatCache[chatId] = next;
  if (!isActive) return { chatCache };
  const thinkingId = findThinkingOnPath(next.activePath, next.nodeMap);
  return {
    chatCache,
    ...next,
    isActivePathGenerating: thinkingId !== null,
    activePathThinkingMessageId: thinkingId,
  };
};

export const useChatStore = create<ChatState>()((set, get) => ({
  activeChatId: null,
  aiModel: "chatgpt",
  chatCache: {},
  nodeMap: {},
  activePath: [],
  activePollingSessions: new Map(),
  isActivePathGenerating: false,
  activePathThinkingMessageId: null,
  deletedChatIds: new Set(),
  userChats: [],
  allUserChats: [],
  nextUserChatsCursor: null,
  hasMoreUserChats: false,
  isLoadingMoreUserChats: false,
  isLoadingAllUserChats: false,
  hasLoadedAllUserChats: false,
  userChatsPageError: null,
  isLoadingUserChats: false,
  UserChatsError: null,
  isCreatingChat: false,
  isDeletingChat: false,
  isSendingMessage: false,
  isGettingChatMessages: false,
  chatCreationError: null,
  chatDeletionError: null,
  messageSendingError: null,
  chatMessagesError: null,
  inputDrafts: {},
  editingState: null,
  problemTitle: null,
  highlightChatId: null,
  archivedChats: [],
  archivedCount: 0,
  archivedCursor: null,
  archivedById: {},

  getArchivedChats: async (more = false) => {
    const cursor = more ? get().archivedCursor : null;
    try {
      const res = await axios.get<ChatListPageResponse>(
        `${API_URL}/chat/getUserChats`,
        {
          params: {
            limit: CHAT_PAGE_SIZE,
            archived: true,
            ...(cursor ? { cursor } : {}),
          },
        },
      );
      const { chats, pagination, archivedCount = 0 } = res.data;
      set((state) => ({
        archivedChats: more
          ? mergeChatListItems(state.archivedChats, chats)
          : chats,
        archivedCursor: pagination.nextCursor,
        archivedCount,
        archivedById: {
          ...state.archivedById,
          ...Object.fromEntries(chats.map((c) => [c.id, true])),
        },
      }));
    } catch (error) {
      throw new Error(
        getChatListErrorMessage(error, "Failed to load archived chats"),
      );
    }
  },

  setChatPinned: async (chatId, pinned) => {
    try {
      await axios.patch(`${API_URL}/chat/flags`, { chatId, pinned });
    } catch (error) {
      throw new Error(getChatListErrorMessage(error, "Failed to update pin"));
    }
    const apply = (items: ChatListItem[]) =>
      items.map((c) => (c.id === chatId ? { ...c, pinned } : c));
    set((state) => ({
      userChats: apply(state.userChats),
      allUserChats: apply(state.allUserChats),
    }));
    get().highlightChat(chatId);
  },

  setChatArchived: async (chatId, archived) => {
    const chat = [
      ...get().userChats,
      ...get().allUserChats,
      ...get().archivedChats,
    ].find((c) => c.id === chatId);
    try {
      await axios.patch(`${API_URL}/chat/flags`, { chatId, archived });
    } catch (error) {
      throw new Error(
        getChatListErrorMessage(error, "Failed to update archive"),
      );
    }
    const item: ChatListItem = { id: chatId, title: chat?.title ?? "New Chat" };
    const without = (items: ChatListItem[]) =>
      items.filter((c) => c.id !== chatId);
    set((state) => ({
      userChats: archived
        ? without(state.userChats)
        : [item, ...without(state.userChats)],
      allUserChats: archived
        ? without(state.allUserChats)
        : [item, ...without(state.allUserChats)],
      archivedChats: archived
        ? [item, ...without(state.archivedChats)]
        : without(state.archivedChats),
      archivedCount: Math.max(0, state.archivedCount + (archived ? 1 : -1)),
      archivedById: { ...state.archivedById, [chatId]: archived },
    }));
    if (!archived) get().highlightChat(chatId);
  },

  getSharedLinks: async () => {
    try {
      const res = await axios.get<{ shares: SharedLink[] }>(
        `${API_URL}/chat/shares`,
      );
      return res.data.shares;
    } catch (error) {
      throw new Error(
        getChatListErrorMessage(error, "Failed to load shared links"),
      );
    }
  },

  revokeSharedLink: async (shareId) => {
    try {
      await axios.delete(`${API_URL}/chat/share/${shareId}`);
    } catch (error) {
      throw new Error(getChatListErrorMessage(error, "Failed to revoke link"));
    }
  },

  exportChat: async (chatId, title) => {
    // The open chat exports the versions on screen; others use the saved path
    let tree: { nodeMap: Record<string, MessageNode>; activePath: string[] };
    if (get().activeChatId === chatId && get().activePath.length > 0) {
      tree = { nodeMap: get().nodeMap, activePath: get().activePath };
    } else {
      try {
        const res = await axios.get(`${API_URL}/chat/getMessages`, {
          params: { chatId },
        });
        const nodes = res.data.nodes as MessageNode[];
        tree = {
          nodeMap: Object.fromEntries(nodes.map((n) => [n.id, n])),
          activePath: res.data.activePath,
        };
      } catch (error) {
        throw new Error(
          getChatListErrorMessage(error, "Failed to export chat"),
        );
      }
    }

    const sections = tree.activePath
      .map((id) => tree.nodeMap[id])
      .filter((n) => n && n.status === "sent")
      .map((n) => `## ${n.role === "user" ? "You" : "Nova AI"}\n\n${n.text}\n`);
    if (sections.length === 0) throw new Error("Nothing to export yet");

    const url = URL.createObjectURL(
      new Blob([`# ${title}\n\n${sections.join("\n")}`], {
        type: "text/markdown",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    const name = title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
    link.download = `${name.toLowerCase() || "chat"}.md`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  highlightChat: (chatId) => {
    set({ highlightChatId: chatId });
    setTimeout(() => {
      if (get().highlightChatId === chatId) set({ highlightChatId: null });
    }, 1500);
  },

  retrySend: async (chatId, failedMessageId) => {
    const failed = get().nodeMap[failedMessageId];
    if (!failed || get().isSendingMessage) return;
    set((state) =>
      patchChat(state, chatId, (nodeMap, activePath) => {
        delete nodeMap[failedMessageId];
        return {
          nodeMap,
          activePath: activePath.filter((id) => id !== failedMessageId),
        };
      }),
    );
    await get().sendMessage(chatId, failed.text);
  },

  // ── Chat Search defaults ──────────────────────────────────────────────────
  revealTarget: null,
  activePanel: null,
  textQuery: "",
  textScope: loadScope("text"),
  textResults: [],
  textNextCursor: null,
  isSearchingText: false,
  textSearchError: null,
  nodeScope: loadScope("node"),
  nodeGraphOpenedFromChatId: null,
  loadedChatTreeIds: new Set<string>(),
  graphZoom: 1,
  graphSearchOpen: false,
  graphSearchQuery: "",

  sharedChatData: null,
  isSharingChat: false,
  isLoadingSharedChat: false,
  sharedChatError: null,
  isForking: false,
  isSendingChatEmail: false,
  chatEmailError: null,

  // ── Setters ───────────────────────────────────────────────────────────────

  setAiModel: (model) => set({ aiModel: model }),
  setProblemTitle: (title) => set({ problemTitle: title }),

  setActiveChatId: (chatId) => {
    const { chatCache } = get();
    const cache = chatId ? chatCache[chatId] : null;
    const nodeMap = cache?.nodeMap ?? {};
    const activePath = cache?.activePath ?? [];
    const thinkingId = findThinkingOnPath(activePath, nodeMap);
    set({
      activeChatId: chatId,
      nodeMap,
      activePath,
      isActivePathGenerating: thinkingId !== null,
      activePathThinkingMessageId: thinkingId,
    });
  },

  // ── Draft actions ─────────────────────────────────────────────────────────

  setInputDraft: (chatId, text) => {
    lsSetDraft(chatId, text);
    set((state) => ({ inputDrafts: { ...state.inputDrafts, [chatId]: text } }));
  },

  clearInputDraft: (chatId) => {
    lsRemoveDraft(chatId);
    set((state) => {
      const next = { ...state.inputDrafts };
      delete next[chatId];
      return { inputDrafts: next };
    });
  },

  getInputDraft: (chatId) => lsGetDraft(chatId),

  setEditingState: (editingState) => set({ editingState }),

  // ── Create Chat ───────────────────────────────────────────────────────────

  createChat: async () => {
    const tempId = `temp-${Date.now()}`;
    set((state) => ({
      isCreatingChat: true,
      chatCreationError: null,
      userChats: [
        { id: tempId, title: "New Chat", clientKey: tempId },
        ...state.userChats,
      ],
      allUserChats: [{ id: tempId, title: "New Chat" }, ...state.allUserChats],
    }));

    get().highlightChat(tempId);

    try {
      const res = await axios.post(`${API_URL}/chat/createChat`);
      const realId: string = res.data.chatId;
      if (get().highlightChatId === tempId) get().highlightChat(realId);
      set((state) => ({
        isCreatingChat: false,
        userChats: state.userChats.map((c) =>
          c.id === tempId
            ? { id: realId, title: "New Chat", clientKey: tempId }
            : c,
        ),
        allUserChats: state.allUserChats.map((c) =>
          c.id === tempId ? { id: realId, title: "New Chat" } : c,
        ),
      }));
      return realId;
    } catch (err: any) {
      const msg = err.response?.data?.message ?? "Failed to create chat";
      set((state) => ({
        isCreatingChat: false,
        chatCreationError: msg,
        userChats: state.userChats.filter((c) => c.id !== tempId),
        allUserChats: state.allUserChats.filter((c) => c.id !== tempId),
      }));
      throw new Error(msg);
    }
  },

  renameChat: async (chatId, title) => {
    try {
      const res = await axios.patch(`${API_URL}/chat/title`, {
        chatId,
        title: title.trim(),
      });
      const updatedTitle: string = res.data.chat.title;

      set((state) => ({
        archivedChats: state.archivedChats.map((c) =>
          c.id === chatId ? { ...c, title: updatedTitle } : c,
        ),
        userChats: state.userChats.map((chat) =>
          chat.id === chatId ? { ...chat, title: updatedTitle } : chat,
        ),
        allUserChats: state.allUserChats.map((chat) =>
          chat.id === chatId ? { ...chat, title: updatedTitle } : chat,
        ),
      }));
    } catch (err) {
      const responseMessage = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message
        : undefined;
      const msg = responseMessage ?? "Failed to rename chat";
      throw new Error(msg);
    }
  },

  // ── Delete Chat ───────────────────────────────────────────────────────────

  deleteChat: async (chatId) => {
    const { activePollingSessions, deletedChatIds, activeChatId } = get();

    const newDeletedIds = new Set(deletedChatIds);
    newDeletedIds.add(chatId);

    // Stop all polling sessions for this chat
    const newSessions = new Map(activePollingSessions);
    newSessions.forEach((cId, msgId) => {
      if (cId === chatId) newSessions.delete(msgId);
    });

    lsRemoveDraft(chatId);

    set((state) => {
      const newCache = { ...state.chatCache };
      delete newCache[chatId];
      const newDrafts = { ...state.inputDrafts };
      delete newDrafts[chatId];

      return {
        isDeletingChat: true,
        chatDeletionError: null,
        deletedChatIds: newDeletedIds,
        activePollingSessions: newSessions,
        chatCache: newCache,
        inputDrafts: newDrafts,
        userChats: state.userChats.filter((c) => c.id !== chatId),
        allUserChats: state.allUserChats.filter((c) => c.id !== chatId),
        archivedChats: state.archivedChats.filter((c) => c.id !== chatId),
        archivedCount: state.archivedChats.some((c) => c.id === chatId)
          ? state.archivedCount - 1
          : state.archivedCount,
        editingState:
          state.editingState?.chatId === chatId ? null : state.editingState,
        ...(activeChatId === chatId
          ? {
              activeChatId: null,
              nodeMap: {},
              activePath: [],
              isActivePathGenerating: false,
              activePathThinkingMessageId: null,
            }
          : {}),
      };
    });

    try {
      await axios.delete(`${API_URL}/chat/deleteChat`, { params: { chatId } });
      set({ isDeletingChat: false });
    } catch (err: any) {
      const msg = err.response?.data?.message ?? "Failed to delete chat";
      set({ isDeletingChat: false, chatDeletionError: msg });
      try {
        await get().getUserChats();
      } catch {}
      throw new Error(msg);
    }
  },

  // ── Send Message (linear — new messages appended to activePath tail) ───────

  sendMessage: async (chatId, message) => {
    const { deletedChatIds, aiModel, problemTitle, activePath } = get();
    if (deletedChatIds.has(chatId)) return;

    const tempId = `temp-msg-${Date.now()}`;
    const tempAiId = `temp-a-${Date.now()}`;
    const now = new Date().toISOString();

    const optimisticNode: MessageNode = {
      id: tempId,
      clientKey: tempId,
      chatId,
      parentId: activePath[activePath.length - 1] ?? null,
      text: message,
      role: "user",
      status: "sending",
      aiModel: null,
      feedback: null,
      createdAt: now,
      updatedAt: now,
    };
    // Shows the typing indicator and Stop button before the server answers
    const optimisticAi: MessageNode = {
      ...optimisticNode,
      id: tempAiId,
      clientKey: tempAiId,
      parentId: tempId,
      text: "",
      role: "assistant",
      status: "thinking",
      aiModel,
    };

    set((state) => ({
      isSendingMessage: true,
      messageSendingError: null,
      ...patchChat(state, chatId, (nodeMap, path) => ({
        nodeMap: {
          ...nodeMap,
          [tempId]: optimisticNode,
          [tempAiId]: optimisticAi,
        },
        activePath: [...path, tempId, tempAiId],
      })),
    }));

    try {
      const res = await axios.post(
        `${API_URL}/chat/sendMessage`,
        { message, aiModel, problemTitle },
        { params: { chatId } },
      );

      if (get().deletedChatIds.has(chatId)) return;

      const { userMessage, aiMessage, activePath: serverPath } = res.data;
      const stopped = pendingAborts.delete(tempAiId);

      set((state) => ({
        isSendingMessage: false,
        messageSendingError: null,
        ...patchChat(state, chatId, (nodeMap, path) => {
          delete nodeMap[tempId];
          delete nodeMap[tempAiId];
          nodeMap[userMessage.id] = {
            ...userMessage,
            chatId,
            clientKey: tempId,
          };
          nodeMap[aiMessage.id] = {
            ...aiMessage,
            chatId,
            clientKey: tempAiId,
            ...(stopped ? { status: "aborted" as const } : {}),
          };
          return {
            nodeMap,
            activePath: serverPath ?? [
              ...path.filter((id) => id !== tempId && id !== tempAiId),
              userMessage.id,
              aiMessage.id,
            ],
          };
        }),
      }));

      if (stopped) persistAbort(aiMessage.id);
      else startPolling(chatId, aiMessage.id, set, get);
    } catch (err: any) {
      const msg = err.response?.data?.message ?? "Failed to send message";
      pendingAborts.delete(tempAiId);
      set((state) => ({
        isSendingMessage: false,
        messageSendingError: msg,
        ...patchChat(state, chatId, (nodeMap, path) => {
          delete nodeMap[tempAiId];
          if (nodeMap[tempId])
            nodeMap[tempId] = { ...nodeMap[tempId], status: "error" };
          return { nodeMap, activePath: path.filter((id) => id !== tempAiId) };
        }),
      }));
      throw new Error(msg);
    }
  },

  // ── Create Edit Branch ────────────────────────────────────────────────────
  // Branches at USER level. Creates a sibling user message node.
  // Navigator chevrons appear on user message bubbles.

  createEditBranch: async (chatId, sourceUserMessageId, newText) => {
    const { deletedChatIds, aiModel, problemTitle, nodeMap, activePath } =
      get();
    if (deletedChatIds.has(chatId)) return;

    const sourceNode = nodeMap[sourceUserMessageId];
    if (!sourceNode) return;

    const now = new Date().toISOString();
    const tempUserId = `temp-u-${Date.now()}`;
    const tempAiId = `temp-a-${Date.now() + 1}`;

    const optimisticUser: MessageNode = {
      id: tempUserId,
      clientKey: tempUserId,
      chatId,
      parentId: sourceNode.parentId, // same parent as original = sibling
      text: newText,
      role: "user",
      status: "sending",
      aiModel: null,
      feedback: null,
      createdAt: now,
      updatedAt: now,
    };

    const optimisticAi: MessageNode = {
      id: tempAiId,
      clientKey: tempAiId,
      chatId,
      parentId: tempUserId,
      text: "",
      role: "assistant",
      status: "thinking",
      aiModel,
      feedback: null,
      createdAt: now,
      updatedAt: now,
    };

    // New path: everything before the source user message, then new nodes
    const pathToParent = buildPathToParent(activePath, sourceUserMessageId);
    const newActivePath = [...pathToParent, tempUserId, tempAiId];

    set((state) => {
      const newNodeMap = {
        ...state.nodeMap,
        [tempUserId]: optimisticUser,
        [tempAiId]: optimisticAi,
      };
      const thinkingId = findThinkingOnPath(newActivePath, newNodeMap);
      const newCache = {
        ...state.chatCache,
        [chatId]: { nodeMap: newNodeMap, activePath: newActivePath },
      };
      return {
        isSendingMessage: true,
        editingState: null,
        nodeMap: newNodeMap,
        activePath: newActivePath,
        isActivePathGenerating: thinkingId !== null,
        activePathThinkingMessageId: thinkingId,
        chatCache: newCache,
      };
    });

    try {
      const res = await axios.post(`${API_URL}/chat/branch`, {
        chatId,
        sourceMessageId: sourceUserMessageId,
        message: newText,
        branchType: "edit",
        aiModel,
        problemTitle,
      });

      if (get().deletedChatIds.has(chatId)) return;
      const stopped = pendingAborts.delete(tempAiId);

      const {
        newUserMessage,
        aiPlaceholder,
        activePath: serverPath,
      } = res.data;

      set((state) => {
        if (state.activeChatId !== chatId)
          return {
            isSendingMessage: false,
            ...patchChat(state, chatId, RELOAD),
          };
        const newNodeMap = { ...state.nodeMap };
        delete newNodeMap[tempUserId];
        delete newNodeMap[tempAiId];
        newNodeMap[newUserMessage.id] = {
          ...newUserMessage,
          chatId,
          clientKey: tempUserId,
        };
        newNodeMap[aiPlaceholder.id] = {
          ...aiPlaceholder,
          chatId,
          clientKey: tempAiId,
          ...(stopped ? { status: "aborted" as const } : {}),
        };

        const finalPath = serverPath ?? [
          ...pathToParent,
          newUserMessage.id,
          aiPlaceholder.id,
        ];
        const thinkingId = findThinkingOnPath(finalPath, newNodeMap);
        const newCache = {
          ...state.chatCache,
          [chatId]: { nodeMap: newNodeMap, activePath: finalPath },
        };

        return {
          isSendingMessage: false,
          nodeMap: newNodeMap,
          activePath: finalPath,
          isActivePathGenerating: thinkingId !== null,
          activePathThinkingMessageId: thinkingId,
          chatCache: newCache,
        };
      });

      if (stopped) persistAbort(aiPlaceholder.id);
      else startPolling(chatId, aiPlaceholder.id, set, get);
    } catch (err: any) {
      pendingAborts.delete(tempAiId);
      const msg = err.response?.data?.message ?? "Failed to create edit branch";
      // Rollback: remove temp nodes, restore original path
      set((state) => {
        if (state.activeChatId !== chatId)
          return {
            isSendingMessage: false,
            ...patchChat(state, chatId, RELOAD),
          };
        const newNodeMap = { ...state.nodeMap };
        delete newNodeMap[tempUserId];
        delete newNodeMap[tempAiId];
        const newCache = {
          ...state.chatCache,
          [chatId]: { nodeMap: newNodeMap, activePath },
        };
        return {
          isSendingMessage: false,
          messageSendingError: msg,
          nodeMap: newNodeMap,
          activePath,
          isActivePathGenerating: false,
          activePathThinkingMessageId: null,
          chatCache: newCache,
        };
      });
      throw new Error(msg);
    }
  },

  // ── Create Regenerate Branch ──────────────────────────────────────────────
  // Branches at ASSISTANT level. Creates a sibling assistant message node.
  // Navigator chevrons appear on assistant message bubbles.

  createRegenerateBranch: async (chatId, userMessageId) => {
    const { deletedChatIds, aiModel, problemTitle, nodeMap, activePath } =
      get();
    if (deletedChatIds.has(chatId)) return;

    const userNode = nodeMap[userMessageId];
    if (!userNode) return;

    const now = new Date().toISOString();
    const tempAiId = `temp-a-${Date.now()}`;

    const optimisticAi: MessageNode = {
      id: tempAiId,
      clientKey: tempAiId,
      chatId,
      parentId: userMessageId, // sibling of the existing AI response
      text: "",
      role: "assistant",
      status: "thinking",
      aiModel,
      feedback: null,
      createdAt: now,
      updatedAt: now,
    };

    // New path: up to and including the user message, then new AI node
    const pathToUser = buildPathToSource(activePath, userMessageId);
    const newActivePath = [...pathToUser, tempAiId];

    set((state) => {
      const newNodeMap = { ...state.nodeMap, [tempAiId]: optimisticAi };
      const thinkingId = findThinkingOnPath(newActivePath, newNodeMap);
      const newCache = {
        ...state.chatCache,
        [chatId]: { nodeMap: newNodeMap, activePath: newActivePath },
      };
      return {
        isSendingMessage: true,
        nodeMap: newNodeMap,
        activePath: newActivePath,
        isActivePathGenerating: thinkingId !== null,
        activePathThinkingMessageId: thinkingId,
        chatCache: newCache,
      };
    });

    try {
      const res = await axios.post(`${API_URL}/chat/branch`, {
        chatId,
        sourceMessageId: userMessageId,
        message: userNode.text,
        branchType: "regenerate",
        aiModel,
        problemTitle,
      });

      if (get().deletedChatIds.has(chatId)) return;
      const stopped = pendingAborts.delete(tempAiId);

      const { aiPlaceholder, activePath: serverPath } = res.data;

      set((state) => {
        if (state.activeChatId !== chatId)
          return {
            isSendingMessage: false,
            ...patchChat(state, chatId, RELOAD),
          };
        const newNodeMap = { ...state.nodeMap };
        delete newNodeMap[tempAiId];
        newNodeMap[aiPlaceholder.id] = {
          ...aiPlaceholder,
          chatId,
          clientKey: tempAiId,
          ...(stopped ? { status: "aborted" as const } : {}),
        };

        const finalPath = serverPath ?? [...pathToUser, aiPlaceholder.id];
        const thinkingId = findThinkingOnPath(finalPath, newNodeMap);
        const newCache = {
          ...state.chatCache,
          [chatId]: { nodeMap: newNodeMap, activePath: finalPath },
        };

        return {
          isSendingMessage: false,
          nodeMap: newNodeMap,
          activePath: finalPath,
          isActivePathGenerating: thinkingId !== null,
          activePathThinkingMessageId: thinkingId,
          chatCache: newCache,
        };
      });

      if (stopped) persistAbort(aiPlaceholder.id);
      else startPolling(chatId, aiPlaceholder.id, set, get);
    } catch (err: any) {
      pendingAborts.delete(tempAiId);
      const msg = err.response?.data?.message ?? "Failed to regenerate";
      // Rollback
      set((state) => {
        if (state.activeChatId !== chatId)
          return {
            isSendingMessage: false,
            ...patchChat(state, chatId, RELOAD),
          };
        const newNodeMap = { ...state.nodeMap };
        delete newNodeMap[tempAiId];
        const newCache = {
          ...state.chatCache,
          [chatId]: { nodeMap: newNodeMap, activePath },
        };
        return {
          isSendingMessage: false,
          messageSendingError: msg,
          nodeMap: newNodeMap,
          activePath,
          isActivePathGenerating: false,
          activePathThinkingMessageId: null,
          chatCache: newCache,
        };
      });
      throw new Error(msg);
    }
  },

  // ── Navigate Branch ───────────────────────────────────────────────────────
  // Called by BranchNavigator on chevron click.
  // targetMessageId = the sibling to navigate to.
  // New activePath = prefix up to target's parent + target + latest leaf of target.

  navigateBranch: async (chatId, targetMessageId) => {
    const { nodeMap, activePath } = get();
    const targetNode = nodeMap[targetMessageId];
    if (!targetNode) return;

    const parentId = targetNode.parentId;
    let pathPrefix: string[];

    if (parentId === null) {
      pathPrefix = [];
    } else {
      const parentIdx = activePath.indexOf(parentId);
      pathPrefix = parentIdx === -1 ? [] : activePath.slice(0, parentIdx + 1);
    }

    const latestTail = walkToLatestLeafLocal(targetMessageId, nodeMap);
    const newActivePath = [...pathPrefix, ...latestTail];

    set((state) => {
      const thinkingId = findThinkingOnPath(newActivePath, state.nodeMap);
      const newCache = {
        ...state.chatCache,
        [chatId]: { nodeMap: state.nodeMap, activePath: newActivePath },
      };
      return {
        activePath: newActivePath,
        isActivePathGenerating: thinkingId !== null,
        activePathThinkingMessageId: thinkingId,
        chatCache: newCache,
      };
    });

    // Persist to DB — fire and forget
    axios
      .patch(`${API_URL}/chat/activePath`, {
        chatId,
        activePath: newActivePath,
      })
      .catch((err) => console.error("Failed to persist activePath:", err));
  },

  // ── Reveal Message ───────────────────────────────────────────────────────
  // Shared by Text Search and Node Search. Ensures the target chat's full
  // tree is cached, makes it the active chat if it isn't already, then
  // delegates to navigateBranch to rebuild activePath through the target
  // node — so the reveal logic itself is never duplicated.

  revealMessage: async (chatId, messageId) => {
    const {
      chatCache,
      activeChatId,
      getChatMessages,
      setActiveChatId,
      navigateBranch,
    } = get();

    if (!chatCache[chatId]) {
      try {
        await getChatMessages(chatId);
      } catch (err) {
        console.error("Failed to load chat for reveal:", err);
        return null;
      }
    }

    if (!get().chatCache[chatId]?.nodeMap[messageId]) {
      console.error(
        `revealMessage: message ${messageId} not found in chat ${chatId}`,
      );
      return null;
    }

    // Publish the target BEFORE switching chats / rebuilding the path, so
    // ChatMessageList knows not to snap to the bottom and instead scrolls to
    // this exact message once it is rendered.
    const nonce = ++revealNonce;
    set({ revealTarget: { chatId, messageId, nonce } });
    // Safety net: never leave a stale target behind (it would suppress the
    // normal scroll-to-bottom behaviour) if the bubble never renders.
    setTimeout(() => get().clearRevealTarget(nonce), 5000);

    if (activeChatId !== chatId) {
      setActiveChatId(chatId);
    }

    await navigateBranch(chatId, messageId);
    return messageId;
  },

  clearRevealTarget: (nonce) => {
    const current = get().revealTarget;
    if (!current) return;
    if (nonce !== undefined && current.nonce !== nonce) return;
    set({ revealTarget: null });
  },

  // ── Chat Search (Text Search + Node Search) ──────────────────────────────
  // Note: runTextSearch reads activeChatId directly via get() — no
  // cross-store lookup needed since this lives in the same store as the
  // chat data itself.

  openTextSearch: (scope) => {
    set({
      activePanel: "text",
      textScope: scope ?? get().textScope,
      graphSearchOpen: false,
      graphSearchQuery: "",
    });
    get().runTextSearch();
  },

  openNodeSearch: (activeChatId) => {
    set({
      activePanel: "node",
      nodeScope: get().nodeScope, // remembered tab (persisted)
      nodeGraphOpenedFromChatId: activeChatId,
      loadedChatTreeIds: new Set(activeChatId ? [activeChatId] : []),
      graphZoom: 1,
      graphSearchOpen: false,
      graphSearchQuery: "",
    });
  },

  closeSearchPanel: () => set({ activePanel: null }),

  setTextQuery: (textQuery) => {
    // Flag "searching" immediately so the panel never flashes
    // "No messages found" during the debounce window.
    set({ textQuery, isSearchingText: textQuery.trim().length > 0 });
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      get().runTextSearch();
    }, 250);
  },

  setTextScope: (textScope) => {
    saveScope("text", textScope);
    set({ textScope });
    get().runTextSearch();
  },

  runTextSearch: async (opts = {}) => {
    const { textQuery, textScope, activeChatId } = get();
    if (!textQuery.trim()) {
      set({ textResults: [], textNextCursor: null, isSearchingText: false });
      return;
    }
    if (textScope === "chat" && !activeChatId) {
      set({ textResults: [], textNextCursor: null, isSearchingText: false });
      return;
    }

    const requestId = ++searchRequestSeq;
    set({ isSearchingText: true, textSearchError: null });
    try {
      const res = await axios.get(`${API_URL}/chat/searchMessages`, {
        params: {
          q: textQuery,
          scope: textScope,
          chatId: textScope === "chat" ? activeChatId : undefined,
          cursor: opts.append ? get().textNextCursor : undefined,
        },
      });
      if (requestId !== searchRequestSeq) return; // superseded by a newer search
      const { results, nextCursor } = res.data as {
        results: SearchResult[];
        nextCursor: string | null;
      };
      set((state) => ({
        textResults: opts.append ? [...state.textResults, ...results] : results,
        textNextCursor: nextCursor,
        isSearchingText: false,
      }));
    } catch (err: any) {
      if (requestId !== searchRequestSeq) return;
      const msg = err.response?.data?.message ?? "Search failed";
      set({ isSearchingText: false, textSearchError: msg });
    }
  },

  setNodeScope: (nodeScope) => {
    saveScope("node", nodeScope);
    set({
      nodeScope,
      graphZoom: 1,
      graphSearchOpen: false,
      graphSearchQuery: "",
    });
  },

  markChatTreeLoaded: (chatId) =>
    set((state) => ({
      loadedChatTreeIds: new Set(state.loadedChatTreeIds).add(chatId),
    })),

  setGraphZoom: (graphZoom) => set({ graphZoom }),

  openGraphSearch: () => set({ graphSearchOpen: true }),
  closeGraphSearch: () => set({ graphSearchOpen: false, graphSearchQuery: "" }),
  setGraphSearchQuery: (graphSearchQuery) => set({ graphSearchQuery }),

  // ── Set Feedback ──────────────────────────────────────────────────────────

  setFeedback: async (messageId, feedback) => {
    const { nodeMap } = get();
    const node = nodeMap[messageId];
    if (!node) return;
    const chatId = node.chatId;

    // Optimistic update
    set((state) => {
      const newNodeMap = {
        ...state.nodeMap,
        [messageId]: { ...state.nodeMap[messageId], feedback },
      };
      const newCache = {
        ...state.chatCache,
        [chatId]: { ...state.chatCache[chatId], nodeMap: newNodeMap },
      };
      return { nodeMap: newNodeMap, chatCache: newCache };
    });

    try {
      await axios.patch(`${API_URL}/chat/message/${messageId}/feedback`, {
        feedback,
      });
    } catch (err) {
      // Rollback
      set((state) => {
        const newNodeMap = {
          ...state.nodeMap,
          [messageId]: { ...state.nodeMap[messageId], feedback: node.feedback },
        };
        const newCache = {
          ...state.chatCache,
          [chatId]: { ...state.chatCache[chatId], nodeMap: newNodeMap },
        };
        return { nodeMap: newNodeMap, chatCache: newCache };
      });
      console.error("Failed to persist feedback:", err);
    }
  },

  // ── Get Messages ──────────────────────────────────────────────────────────
  // Fetches the full tree (all nodes) + resolved activePath from server.
  // Builds nodeMap, caches per chatId, resumes polling for any thinking nodes.

  getChatMessages: async (chatId) => {
    if (get().deletedChatIds.has(chatId)) return;
    set({ isGettingChatMessages: true, chatMessagesError: null });

    try {
      const res = await axios.get(`${API_URL}/chat/getMessages`, {
        params: { chatId },
      });

      if (get().deletedChatIds.has(chatId)) {
        set({ isGettingChatMessages: false });
        return;
      }

      const { nodes, activePath }: { nodes: any[]; activePath: string[] } =
        res.data;

      const nodeMap: Record<string, MessageNode> = {};
      nodes.forEach((n) => {
        nodeMap[n.id] = { ...n, chatId };
      });

      const thinkingId = findThinkingOnPath(activePath, nodeMap);

      set((state) => {
        const newCache = {
          ...state.chatCache,
          [chatId]: { nodeMap, activePath },
        };
        const isActive = state.activeChatId === chatId;
        return {
          archivedById: {
            ...state.archivedById,
            [chatId]: res.data.isArchived === true,
          },
          isGettingChatMessages: false,
          chatMessagesError: null,
          chatCache: newCache,
          ...(isActive
            ? {
                nodeMap,
                activePath,
                isActivePathGenerating: thinkingId !== null,
                activePathThinkingMessageId: thinkingId,
              }
            : {}),
        };
      });

      // Resume background polling for ALL thinking nodes (not just active path)
      nodes
        .filter((n) => n.role === "assistant" && n.status === "thinking")
        .forEach((n) => startPolling(chatId, n.id, set, get));
    } catch (err: any) {
      const msg = err.response?.data?.message ?? "Failed to load messages";
      set({ isGettingChatMessages: false, chatMessagesError: msg });
      throw new Error(msg);
    }
  },

  // ── Get User Chats ────────────────────────────────────────────────────────

  getUserChats: async () => {
    set({
      isLoadingUserChats: true,
      UserChatsError: null,
      userChatsPageError: null,
      userChats: [],
      allUserChats: [],
      nextUserChatsCursor: null,
      hasMoreUserChats: false,
      isLoadingMoreUserChats: false,
      hasLoadedAllUserChats: false,
    });
    try {
      const res = await fetchUserChatPage();
      const { chats, pagination, archivedCount = 0 } = res.data;
      set({
        userChats: chats,
        archivedCount,
        allUserChats: chats,
        nextUserChatsCursor: pagination.nextCursor,
        hasMoreUserChats: pagination.hasMore,
        hasLoadedAllUserChats: !pagination.hasMore,
        isLoadingUserChats: false,
      });
    } catch (error) {
      const msg = getChatListErrorMessage(error, "Failed to load chats");
      set({ isLoadingUserChats: false, UserChatsError: msg });
      throw new Error(msg);
    }
  },

  loadMoreUserChats: async () => {
    const {
      hasMoreUserChats,
      nextUserChatsCursor,
      isLoadingUserChats,
      isLoadingMoreUserChats,
    } = get();
    if (!hasMoreUserChats || isLoadingUserChats || isLoadingMoreUserChats) {
      return;
    }
    if (!nextUserChatsCursor) {
      const msg = "Chat pagination cursor is missing";
      set({ userChatsPageError: msg });
      throw new Error(msg);
    }

    set({ isLoadingMoreUserChats: true, userChatsPageError: null });
    try {
      const res = await fetchUserChatPage(nextUserChatsCursor);
      const { chats, pagination } = res.data;
      set((state) => ({
        userChats: mergeChatListItems(state.userChats, chats),
        allUserChats: mergeChatListItems(state.allUserChats, chats),
        nextUserChatsCursor: pagination.nextCursor,
        hasMoreUserChats: pagination.hasMore,
        hasLoadedAllUserChats: !pagination.hasMore,
        isLoadingMoreUserChats: false,
      }));
    } catch (error) {
      const msg = getChatListErrorMessage(error, "Failed to load more chats");
      set({ isLoadingMoreUserChats: false, userChatsPageError: msg });
      throw new Error(msg);
    }
  },

  getAllUserChats: async () => {
    if (get().hasLoadedAllUserChats || get().isLoadingAllUserChats) return;

    set({ isLoadingAllUserChats: true, userChatsPageError: null });
    try {
      if (get().isLoadingUserChats) {
        set({ isLoadingAllUserChats: false });
        return;
      } else if (get().userChats.length === 0) {
        await get().getUserChats();
      }

      const initialState = get();
      if (initialState.UserChatsError) {
        throw new Error(initialState.UserChatsError);
      }

      let allChats = initialState.allUserChats;
      let cursor = initialState.nextUserChatsCursor;
      let hasMore = initialState.hasMoreUserChats;

      while (hasMore) {
        if (!cursor) {
          throw new Error("Chat pagination ended before all chats loaded");
        }

        const res = await fetchUserChatPage(cursor);
        const { chats, pagination } = res.data;
        allChats = mergeChatListItems(allChats, chats);
        set({ allUserChats: allChats });

        if (pagination.hasMore && pagination.nextCursor === cursor) {
          throw new Error("Chat pagination did not advance");
        }
        cursor = pagination.nextCursor;
        hasMore = pagination.hasMore;
      }

      set({
        allUserChats: allChats,
        hasLoadedAllUserChats: true,
        isLoadingAllUserChats: false,
        userChatsPageError: null,
      });
    } catch (error) {
      const msg = getChatListErrorMessage(error, "Failed to load all chats");
      set({
        isLoadingAllUserChats: false,
        userChatsPageError: msg,
      });
      throw new Error(msg);
    }
  },

  moveChatToTop: (chatId) => {
    set((state) => {
      const chat =
        state.userChats.find((item) => item.id === chatId) ??
        state.allUserChats.find((item) => item.id === chatId);
      if (!chat) return state;

      const moveFirst = (items: ChatListItem[]) => [
        chat,
        ...items.filter((item) => item.id !== chatId),
      ];

      return {
        userChats: moveFirst(state.userChats),
        allUserChats: moveFirst(state.allUserChats),
      };
    });
  },

  // ── Abort Active Generation ───────────────────────────────────────────────
  // Aborts ONLY the thinking message visible on the current activePath.
  // Background generations on other branches continue unaffected.

  abortActiveGeneration: async () => {
    const { activePathThinkingMessageId, activeChatId } = get();
    if (!activePathThinkingMessageId || !activeChatId) return;

    const chatId = activeChatId;
    const messageId = activePathThinkingMessageId;

    // Update UI immediately (abort-first pattern)
    set((state) => {
      const newSessions = new Map(state.activePollingSessions);
      newSessions.delete(messageId);

      const newNodeMap = {
        ...state.nodeMap,
        [messageId]: {
          ...state.nodeMap[messageId],
          status: "aborted" as const,
          text: "AI generation aborted",
        },
      };
      const newCache = {
        ...state.chatCache,
        [chatId]: { nodeMap: newNodeMap, activePath: state.activePath },
      };

      return {
        activePollingSessions: newSessions,
        isActivePathGenerating: false,
        activePathThinkingMessageId: null,
        nodeMap: newNodeMap,
        chatCache: newCache,
      };
    });

    // No server id yet: remember the Stop and apply it when the reply arrives
    if (messageId.startsWith("temp-")) pendingAborts.add(messageId);
    else await persistAbort(messageId);
  },

  shareChat: async (chatId) => {
    set({ isSharingChat: true });
    try {
      const res = await axios.post(`${API_URL}/chat/share`, { chatId });
      const shareId: string = res.data.shareId;
      const shareUrl = `${window.location.origin}?sharedChat=${shareId}`;
      set({ isSharingChat: false });
      return shareUrl;
    } catch (err: any) {
      set({ isSharingChat: false });
      throw err;
    }
  },

  getSharedChat: async (shareId) => {
    set({ isLoadingSharedChat: true, sharedChatError: null });
    try {
      const res = await axios.get(`${API_URL}/chat/shared/${shareId}`);
      set({ sharedChatData: res.data.data });
    } catch (err: any) {
      const status = err?.response?.status;
      const message =
        status === 410
          ? "This shared link has expired"
          : status === 404
            ? "This link is invalid or could not be found"
            : (err?.response?.data?.message ?? "Failed to load shared chat");
      set({ sharedChatError: message });
    } finally {
      set({ isLoadingSharedChat: false });
    }
  },

  forkSharedChat: async (shareId) => {
    set({ isForking: true });
    try {
      const res = await axios.post(`${API_URL}/chat/fork`, { shareId });
      return res.data.chatId as string;
    } catch (err: any) {
      if (err.response?.status === 409) {
        const alreadyForkedError = new Error(
          err.response.data.message ?? "Already forked",
        ) as any;
        alreadyForkedError.alreadyForked = true;
        alreadyForkedError.existingChatId = err.response.data.chatId as string;
        throw alreadyForkedError;
      }
      throw err;
    } finally {
      set({ isForking: false });
    }
  },

  clearSharedChat: () => {
    set({
      sharedChatData: null,
      sharedChatError: null,
      isLoadingSharedChat: false,
    });
  },

  sendChatEmail: async ({ chatId, recipientEmail, shareUrl }) => {
    set({ isSendingChatEmail: true, chatEmailError: null });
    try {
      await axios.post(`${API_URL}/chat/email`, {
        chatId,
        recipientEmail,
        shareUrl,
      });
    } catch (err: any) {
      const msg = err.response?.data?.message ?? "Failed to send email";
      set({ chatEmailError: msg });
      throw new Error(msg);
    } finally {
      set({ isSendingChatEmail: false });
    }
  },

  // ── Reset ─────────────────────────────────────────────────────────────────
  // inputDrafts intentionally preserved across dialog close/open.

  resetStore: () => {
    get().activePollingSessions.clear();
    set({
      activeChatId: null,
      aiModel: "chatgpt",
      chatCache: {},
      nodeMap: {},
      activePath: [],
      activePollingSessions: new Map(),
      isActivePathGenerating: false,
      activePathThinkingMessageId: null,
      deletedChatIds: new Set(),
      archivedChats: [],
      archivedCount: 0,
      archivedCursor: null,
      archivedById: {},
      userChats: [],
      allUserChats: [],
      nextUserChatsCursor: null,
      hasMoreUserChats: false,
      isLoadingMoreUserChats: false,
      isLoadingAllUserChats: false,
      hasLoadedAllUserChats: false,
      userChatsPageError: null,
      isLoadingUserChats: false,
      UserChatsError: null,
      isCreatingChat: false,
      isDeletingChat: false,
      isSendingMessage: false,
      isGettingChatMessages: false,
      chatCreationError: null,
      chatDeletionError: null,
      messageSendingError: null,
      chatMessagesError: null,
      editingState: null,
      problemTitle: null,
      // Chat Search state also clears when the dialog closes
      activePanel: null,
      textQuery: "",
      textScope: loadScope("text"), // remembered tab survives dialog close
      textResults: [],
      textNextCursor: null,
      isSearchingText: false,
      textSearchError: null,
      revealTarget: null,
      nodeScope: loadScope("node"),
      nodeGraphOpenedFromChatId: null,
      loadedChatTreeIds: new Set<string>(),
      graphZoom: 1,
      graphSearchOpen: false,
      graphSearchQuery: "",
      // inputDrafts preserved intentionally
    });
  },
}));

// ─────────────────────────────────────────────────────────────────────────────
// Message-Scoped Polling
// Background polling continues regardless of active chat or branch.
// stopPolling is always called in the finally/error path — no zombie sessions.
// ─────────────────────────────────────────────────────────────────────────────

const POLL_INTERVAL_MS = 1000;
const POLL_MAX_ATTEMPTS = 60;

async function startPolling(
  chatId: string,
  messageId: string,
  set: any,
  get: any,
) {
  const state = get();
  if (state.deletedChatIds.has(chatId)) return;
  if (state.activePollingSessions.has(messageId)) return;

  set((s: any) => {
    const sessions = new Map(s.activePollingSessions);
    sessions.set(messageId, chatId);
    return { activePollingSessions: sessions };
  });

  let attempts = 0;

  const poll = async () => {
    try {
      attempts++;
      const current = get();
      if (current.deletedChatIds.has(chatId))
        return stopPolling(messageId, set, get);
      if (!current.activePollingSessions.has(messageId)) return;

      const res = await axios.get(`${API_URL}/chat/message/${messageId}`);
      const after = get();

      if (after.deletedChatIds.has(chatId)) return;
      if (!after.activePollingSessions.has(messageId)) return;

      // Don't overwrite locally-aborted state
      const localNode =
        after.nodeMap[messageId] ?? after.chatCache[chatId]?.nodeMap[messageId];
      if (localNode?.status === "aborted")
        return stopPolling(messageId, set, get);

      const updated: MessageNode = {
        ...res.data.message,
        chatId,
        clientKey: localNode?.clientKey,
      };

      set((s: any) => {
        // Update in both nodeMap (if active chat) and chatCache
        const cacheEntry = s.chatCache[chatId];
        const newCacheNodeMap = cacheEntry
          ? { ...cacheEntry.nodeMap, [messageId]: updated }
          : { [messageId]: updated };

        const newCache = {
          ...s.chatCache,
          [chatId]: { ...cacheEntry, nodeMap: newCacheNodeMap },
        };

        const isActive = s.activeChatId === chatId;
        const newNodeMap = isActive
          ? { ...s.nodeMap, [messageId]: updated }
          : s.nodeMap;

        const thinkingId = isActive
          ? findThinkingOnPath(s.activePath, newNodeMap)
          : s.activePathThinkingMessageId;

        return {
          chatCache: newCache,
          ...(isActive
            ? {
                nodeMap: newNodeMap,
                isActivePathGenerating: thinkingId !== null,
                activePathThinkingMessageId: thinkingId,
              }
            : {}),
        };
      });

      if (
        updated.status === "sent" ||
        updated.status === "error" ||
        updated.status === "aborted"
      ) {
        return stopPolling(messageId, set, get);
      }

      if (attempts >= POLL_MAX_ATTEMPTS) {
        const timedOut = {
          ...updated,
          status: "error" as const,
          text: "Response timed out",
        };
        set((s: any) => {
          const cacheEntry = s.chatCache[chatId];
          const newCacheNodeMap = cacheEntry
            ? { ...cacheEntry.nodeMap, [messageId]: timedOut }
            : { [messageId]: timedOut };
          const newCache = {
            ...s.chatCache,
            [chatId]: { ...cacheEntry, nodeMap: newCacheNodeMap },
          };
          const isActive = s.activeChatId === chatId;
          const newNodeMap = isActive
            ? { ...s.nodeMap, [messageId]: timedOut }
            : s.nodeMap;
          return {
            chatCache: newCache,
            ...(isActive
              ? {
                  nodeMap: newNodeMap,
                  isActivePathGenerating: false,
                  activePathThinkingMessageId: null,
                }
              : {}),
          };
        });
        return stopPolling(messageId, set, get);
      }

      setTimeout(poll, POLL_INTERVAL_MS);
    } catch (err: any) {
      const status = err.response?.status;
      if (status === 404 || status === 410)
        return stopPolling(messageId, set, get);
      if (attempts < 3) setTimeout(poll, POLL_INTERVAL_MS * 2);
      else stopPolling(messageId, set, get);
    }
  };

  setTimeout(poll, POLL_INTERVAL_MS);
}

function stopPolling(messageId: string, set: any, get: any) {
  set((s: any) => {
    const sessions = new Map(s.activePollingSessions);
    sessions.delete(messageId);
    const thinkingId = findThinkingOnPath(s.activePath, s.nodeMap);
    return {
      activePollingSessions: sessions,
      isActivePathGenerating: thinkingId !== null,
      activePathThinkingMessageId: thinkingId,
    };
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Pure utilities (no store access)
// ─────────────────────────────────────────────────────────────────────────────

function findThinkingOnPath(
  activePath: string[],
  nodeMap: Record<string, MessageNode>,
): string | null {
  for (const id of activePath) {
    if (nodeMap[id]?.status === "thinking") return id;
  }
  return null;
}

function walkToLatestLeafLocal(
  startId: string,
  nodeMap: Record<string, MessageNode>,
  visited = new Set<string>(),
): string[] {
  if (visited.has(startId)) return [startId];
  visited.add(startId);

  const children = Object.values(nodeMap)
    .filter((n) => n.parentId === startId)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

  if (children.length === 0) return [startId];
  return [startId, ...walkToLatestLeafLocal(children[0].id, nodeMap, visited)];
}

/** Returns activePath slice up to (NOT including) targetId. For edit branching. */
function buildPathToParent(activePath: string[], targetId: string): string[] {
  const idx = activePath.indexOf(targetId);
  return idx === -1 ? [] : activePath.slice(0, idx);
}

/** Returns activePath slice up to AND including sourceId. For regenerate branching. */
function buildPathToSource(activePath: string[], sourceId: string): string[] {
  const idx = activePath.indexOf(sourceId);
  return idx === -1 ? [sourceId] : activePath.slice(0, idx + 1);
}

// ─────────────────────────────────────────────────────────────────────────────
// Exported selectors
// ─────────────────────────────────────────────────────────────────────────────

// Stable reference cache for selectVisibleMessages.
// Zustand requires getSnapshot to return the same reference when data hasn't changed.
// Without this, .map().filter() produces a new array every call → infinite loop.
let _cachedPath: string[] = [];
let _cachedNodeMap: Record<string, MessageNode> = {};
let _cachedMessages: MessageNode[] = [];

export function selectVisibleMessages(state: ChatState): MessageNode[] {
  // Return cached result if neither activePath nor nodeMap reference changed
  if (state.activePath === _cachedPath && state.nodeMap === _cachedNodeMap) {
    return _cachedMessages;
  }

  _cachedPath = state.activePath;
  _cachedNodeMap = state.nodeMap;
  _cachedMessages = state.activePath
    .map((id) => state.nodeMap[id])
    .filter(Boolean) as MessageNode[];

  return _cachedMessages;
}

/**
 * All siblings of a message node (nodes with the same parentId and same role).
 * Sorted by createdAt ascending (oldest = index 0).
 * Used by BranchNavigator to determine version count and current index.
 */
export function selectSiblings(
  nodeMap: Record<string, MessageNode>,
  messageId: string,
): MessageNode[] {
  const node = nodeMap[messageId];
  if (!node) return [];
  return Object.values(nodeMap)
    .filter((n) => n.parentId === node.parentId && n.role === node.role)
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
}

/** 0-based index of messageId among its siblings. */
export function selectSiblingIndex(
  nodeMap: Record<string, MessageNode>,
  messageId: string,
): number {
  return selectSiblings(nodeMap, messageId).findIndex(
    (s) => s.id === messageId,
  );
}
