import React, { useEffect, useRef, useState } from "react";
import { GitBranch } from "lucide-react";
import { useChatStore } from "@/features/chatStore";
import { FloatingDialogOverlayControls } from "@/components/helperComponents/FloatingDialog";
import ScopeToggle from "../shared/ScopeToggle";
import PanelWindowControls from "../shared/PanelWindowControls";
import PanelBackButton from "../shared/PanelBackButton";
import TreeCanvas, { TreeCanvasHandle } from "./TreeCanvas";
import GraphSearchBar from "./GraphSearchBar";
import RecenterButton from "./RecenterButton";

interface NodeSearchPanelProps {
  dialogControls: FloatingDialogOverlayControls;
}

const NodeSearchPanel: React.FC<NodeSearchPanelProps> = ({
  dialogControls,
}) => {
  const nodeScope = useChatStore((s) => s.nodeScope);
  const nodeGraphOpenedFromChatId = useChatStore(
    (s) => s.nodeGraphOpenedFromChatId,
  );
  const isLoadingUserChats = useChatStore((s) => s.isLoadingUserChats);
  const isLoadingAllUserChats = useChatStore((s) => s.isLoadingAllUserChats);
  const hasLoadedAllUserChats = useChatStore((s) => s.hasLoadedAllUserChats);
  const userChatsPageError = useChatStore((s) => s.userChatsPageError);
  const setNodeScope = useChatStore((s) => s.setNodeScope);
  const closeSearchPanel = useChatStore((s) => s.closeSearchPanel);

  const revealMessage = useChatStore((s) => s.revealMessage);
  const getAllUserChats = useChatStore((s) => s.getAllUserChats);

  const treeRef = useRef<TreeCanvasHandle>(null);
  const [matchCount, setMatchCount] = useState(0);
  const [currentMatchIndex, setCurrentMatchIndex] = useState(-1);
  const [isTreeCentered, setIsTreeCentered] = useState(true);

  // All Chats mode needs every chat, while the sidebar itself stays paginated.
  useEffect(() => {
    if (
      nodeScope === "all" &&
      !hasLoadedAllUserChats &&
      !isLoadingUserChats &&
      !isLoadingAllUserChats &&
      !userChatsPageError
    ) {
      getAllUserChats().catch((err) =>
        console.error("Failed to load chat list:", err),
      );
    }
  }, [
    getAllUserChats,
    hasLoadedAllUserChats,
    isLoadingAllUserChats,
    isLoadingUserChats,
    nodeScope,
    userChatsPageError,
  ]);

  const handleScopeChange = (scope: "chat" | "all") => {
    setNodeScope(scope);
  };

  const handleRevealMessage = async (chatId: string, messageId: string) => {
    closeSearchPanel();
    await revealMessage(chatId, messageId);
  };

  return (
    <div
      data-graph-panel
      className="w-full h-full bg-[var(--background)] border border-white/10 rounded-lg shadow-lg flex flex-col overflow-hidden relative"
    >
      {/* Header */}
      <div className="p-3 flex items-center justify-between bg-gradient-to-b from-[var(--brand-muted)] to-transparent border-b border-white/5 flex-shrink-0">
        <div className="flex items-center gap-3 ml-1">
          <PanelBackButton onClick={closeSearchPanel} />
          <GitBranch size={19} className="text-[var(--brand)]" />
          <span className="text-lg font-semibold">Message Tree</span>
          <div className="ml-2">
            <ScopeToggle scope={nodeScope} onChange={handleScopeChange} />
          </div>
        </div>
        <PanelWindowControls dialogControls={dialogControls} />
      </div>

      <GraphSearchBar
        matchCount={matchCount}
        currentMatchIndex={currentMatchIndex}
        totalMatches={matchCount}
        onEnter={() => treeRef.current?.jumpToNextMatch()}
      />

      <TreeCanvas
        ref={treeRef}
        scope={nodeScope}
        openedFromChatId={nodeGraphOpenedFromChatId}
        onCenteredChange={setIsTreeCentered}
        onRevealMessage={handleRevealMessage}
        onMatchesChange={(count, index) => {
          setMatchCount(count);
          setCurrentMatchIndex(index);
        }}
      />

      {nodeScope === "all" && isLoadingAllUserChats && (
        <div
          role="status"
          className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded bg-background/90 px-3 py-1.5 text-xs text-muted-foreground shadow"
        >
          Loading all chats...
        </div>
      )}
      {nodeScope === "all" && userChatsPageError && (
        <div
          role="alert"
          className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded bg-background/95 px-3 py-2 text-xs text-red-400 shadow"
        >
          <span>{userChatsPageError}</span>
          <button
            type="button"
            className="underline underline-offset-2"
            onClick={() =>
              getAllUserChats().catch((error) =>
                console.error("Failed to load chat list:", error),
              )
            }
          >
            Retry
          </button>
        </div>
      )}

      {!isTreeCentered && (
        <RecenterButton onClick={() => treeRef.current?.recenter()} />
      )}
    </div>
  );
};

export default NodeSearchPanel;
