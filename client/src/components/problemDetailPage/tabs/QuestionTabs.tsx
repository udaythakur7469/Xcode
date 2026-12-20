import React, { useCallback, useEffect, useRef, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import {
  BookOpen,
  CheckCircle,
  Flame,
  GalleryVerticalEnd,
  Maximize,
  Minimize,
  NotebookText,
  X,
} from "lucide-react";
import QuestionData from "../questionDescription/question/QuestionData";
import QuestionEditorial from "../questionEditorial/editorial/QuestionEditorial";
import SubmissionTabs from "../questionSubmissions/submissionTabs/SubmissionTabs";
import { AnimatePresence, motion } from "framer-motion";
import DiscussionSection from "../questionDiscussion/DiscussionSection";
import QuestionCodeResults from "../questionResults/QuestionResults";
import { useSubmissionStore } from "@/features/submissionStore";
import { useCommentPanel } from "@/context/commentPanelContext";
import { useAiAnalysisPanel } from "@/context/aiAnalysisPanelContext";
import { useSearchParams } from "next/navigation";

type QuestionTabsProps = {
  showResultsTab?: boolean;
  focusResultsTrigger?: number;
  onCloseResultsTab?: () => void;
  onMaximize?: () => void;
  isMaximized?: boolean;
  code: string;
  language: string;
};

// Valid tabs that can appear in the URL
const VALID_URL_TABS = [
  "description",
  "editorial",
  "submissions",
  "discussion",
] as const;
type ValidUrlTab = (typeof VALID_URL_TABS)[number];

const resolveTabFromParam = (param: string | null): string => {
  if (param && (VALID_URL_TABS as readonly string[]).includes(param)) {
    return param;
  }
  return "description";
};

const QuestionTabs: React.FC<QuestionTabsProps> = ({
  showResultsTab = false,
  focusResultsTrigger = 0,
  onCloseResultsTab,
  onMaximize,
  isMaximized = false,
  code,
  language,
}) => {
  const searchParams = useSearchParams();

  // previousTab is local state only — used for slide animation direction
  const [previousTab, setPreviousTab] = useState("description");
  const [resultsVisible, setResultsVisible] = useState(false);
  const pendingTabRef = useRef<string | null>(null);

  // Derive active tab from URL. `results` is never in URL — it's driven by showResultsTab prop.
  const tabParam = searchParams.get("tab");
  const urlResolvedTab = resolveTabFromParam(tabParam);
  const activeTab =
    resultsVisible && showResultsTab
      ? "results"
      : (pendingTabRef.current ?? urlResolvedTab);

  const { clearSubmitCodeResult } = useSubmissionStore();
  const { setIsOpen } = useCommentPanel();
  const { isOpen: isAiPanelOpen, setIsOpen: setIsAiPanelOpen } =
    useAiAnalysisPanel();

  const handleMaximizeMinimize = useCallback(() => {
    if (onMaximize) onMaximize();
  }, [onMaximize]);

  // Build updated URL with new tab param, preserving all other params
  const buildTabUrl = (newTab: string): string => {
    const params = new URLSearchParams(searchParams.toString());
    if ((VALID_URL_TABS as readonly string[]).includes(newTab)) {
      params.set("tab", newTab);
    } else {
      params.delete("tab");
    }
    // Remove post param when switching away from discussion
    if (newTab !== "discussion") {
      params.delete("post");
    }
    return `?${params.toString()}`;
  };

  const handleTabChange = (newTab: string) => {
    setPreviousTab(activeTab);

    if (activeTab === "discussion") {
      setIsOpen(false);
    }

    if (newTab === "results") {
      pendingTabRef.current = null;
      setResultsVisible(true);
      return;
    }

    // Set the destination synchronously so activeTab doesn't flash the
    // previous URL value while Next propagates the native history update.
    pendingTabRef.current = newTab;
    setResultsVisible(false);
    window.history.replaceState(null, "", buildTabUrl(newTab));
  };

  // When showResultsTab becomes true, visually switch to results
  // (no URL change — results is not a shareable state).
  // Also re-runs on every focusResultsTrigger increment: this handles the
  // case where the results tab is already open (showResultsTab was already
  // true) but the user is elsewhere and submits again — the tab must still
  // snap into focus, not silently stay wherever the user currently is.
  useEffect(() => {
    if (showResultsTab) {
      // Animate in from whichever tab the user is currently viewing.
      setPreviousTab(activeTab === "results" ? urlResolvedTab : activeTab);
      setResultsVisible(true);
    } else {
      setResultsVisible(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showResultsTab, focusResultsTrigger]);

  // Once the URL catches up to the pending tab, clear the ref
  // so future urlResolvedTab changes drive activeTab normally
  useEffect(() => {
    if (pendingTabRef.current && urlResolvedTab === pendingTabRef.current) {
      pendingTabRef.current = null;
    }
  }, [urlResolvedTab]);

  // Keyboard shortcut: Alt+W closes results tab, falls back to description
  useEffect(() => {
    const keyboardShortcut = (e: KeyboardEvent) => {
      const isAlt = e.altKey;
      const isW = e.key === "w" || e.key === "W";

      if (isAlt && isW && showResultsTab) {
        e.preventDefault();
        if (onCloseResultsTab) onCloseResultsTab();
        clearSubmitCodeResult(searchParams.get("title") ?? undefined);
        setResultsVisible(false);
        setPreviousTab("results");
      }
    };

    window.addEventListener("keydown", keyboardShortcut);
    return () => window.removeEventListener("keydown", keyboardShortcut);
  }, [showResultsTab, onCloseResultsTab, clearSubmitCodeResult, searchParams]);

  // Keyboard shortcut: Shift+A toggles the AI Analysis panel — only does
  // anything while the results tab is open, since that's the code the
  // panel analyzes. Toggles (rather than only opening) so the shortcut
  // stays consistent with the "Analyze with AI" button, which also
  // closes the panel if it's already open. Uses e.code (the physical
  // key) instead of e.key, since e.key for a letter can get remapped by
  // some keyboard layouts when a modifier is held, which would silently
  // break the "a"/"A" string comparison.
  useEffect(() => {
    const keyboardShortcut = (e: KeyboardEvent) => {
      const isShift = e.shiftKey;
      const isA = e.code === "KeyA";

      if (isShift && isA && showResultsTab) {
        e.preventDefault();
        setIsAiPanelOpen(!isAiPanelOpen);
      }
    };

    window.addEventListener("keydown", keyboardShortcut);
    return () => window.removeEventListener("keydown", keyboardShortcut);
  }, [showResultsTab, isAiPanelOpen, setIsAiPanelOpen]);

  // Keyboard shortcut: Ctrl+Right to maximize
  useEffect(() => {
    const keyboardShortcut = (e: KeyboardEvent) => {
      const isControl = e.ctrlKey || e.metaKey;
      const isRightArrow = e.key === "ArrowRight";
      // Exclude Shift so this doesn't also fire on Ctrl/Cmd+Shift+→, which
      // is the AI Analysis / Post Comments exit-fullscreen shortcut.
      if (isControl && isRightArrow && !isMaximized && !e.shiftKey) {
        e.preventDefault();
        handleMaximizeMinimize();
      }
    };

    window.addEventListener("keydown", keyboardShortcut);
    return () => window.removeEventListener("keydown", keyboardShortcut);
  }, [isMaximized, handleMaximizeMinimize]);

  // Keyboard shortcuts: Alt+1..5 to switch tabs
  useEffect(() => {
    const keyboardShortcut = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      e.preventDefault();

      const tabsWithResults = [
        "description",
        "editorial",
        "results",
        "submissions",
        "discussion",
      ];
      const tabsWithout = [
        "description",
        "editorial",
        "submissions",
        "discussion",
      ];
      const tabList = showResultsTab ? tabsWithResults : tabsWithout;
      const index = parseInt(e.key) - 1;

      if (index >= 0 && index < tabList.length) {
        handleTabChange(tabList[index]);
      }
    };

    window.addEventListener("keydown", keyboardShortcut);
    return () => window.removeEventListener("keydown", keyboardShortcut);
  }, [showResultsTab, activeTab, searchParams]);

  const onResultsClose = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onCloseResultsTab) onCloseResultsTab();
    clearSubmitCodeResult(searchParams.get("title") ?? undefined);
    setResultsVisible(false);
    setPreviousTab("results");
  };

  // Animation direction
  const getTabIndex = (tabValue: string) => {
    const tabs = showResultsTab
      ? ["description", "editorial", "results", "submissions", "discussion"]
      : ["description", "editorial", "submissions", "discussion"];
    return tabs.indexOf(tabValue);
  };

  const getSlideDirection = () => {
    const currentIndex = getTabIndex(activeTab);
    const previousIndex = getTabIndex(previousTab);
    return currentIndex > previousIndex ? 1 : -1;
  };

  const slideDirection = getSlideDirection();
  const tabVariants = {
    enter: (direction: number) => ({ x: direction * 28, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (direction: number) => ({ x: direction * -28, opacity: 0 }),
  };

  return (
    <div className="h-full w-full pt-0 mt-0">
      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
        className="flex h-full w-full flex-col"
      >
        <TabsList className="w-full shrink-0 flex flex-row justify-stretch">
          <TabsTrigger
            value="description"
            className="hover:bg-gray-100 hover:text-black flex-1 text-center"
          >
            <NotebookText size={18} className="mr-1 text-blue-500" />
            <p className="text-md">Description</p>
          </TabsTrigger>
          <TabsTrigger
            value="editorial"
            className="hover:bg-gray-100 hover:text-black flex-1 text-center"
          >
            <BookOpen size={18} className="mr-1 text-yellow-500" />
            <p className="text-md">Editorial</p>
          </TabsTrigger>
          <AnimatePresence>
            {showResultsTab && (
              <motion.div
                initial={{ scale: 0.8, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.8, opacity: 0, y: 20 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
              >
                <TabsTrigger
                  value="results"
                  className="hover:bg-gray-100 hover:text-black flex-1 text-center relative"
                >
                  <div className="flex items-center justify-center">
                    <CheckCircle size={18} className="mr-1 text-green-500" />
                    <p className="text-md mr-8">Results</p>
                  </div>
                  <X
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 cursor-pointer hover:text-red-500 rounded-sm p-0.5"
                    size={24}
                    onClick={onResultsClose}
                  />
                </TabsTrigger>
              </motion.div>
            )}
          </AnimatePresence>
          <TabsTrigger
            value="submissions"
            className="hover:bg-gray-100 hover:text-black flex-1 text-center"
          >
            <GalleryVerticalEnd size={18} className="mr-1 text-green-500" />
            <p className="text-md">Submissions</p>
          </TabsTrigger>
          <TabsTrigger
            value="discussion"
            className="hover:bg-gray-100 hover:text-black flex-1 text-center"
          >
            <Flame size={18} className="mr-1 text-orange-500" />
            <p className="text-md">Discussion</p>
          </TabsTrigger>
          {isMaximized ? (
            <HoverCard>
              <HoverCardTrigger asChild>
                <Minimize
                  className="ml-2 mr-2 cursor-pointer text-yellow-500 hover:text-yellow-600"
                  size={20}
                  onClick={handleMaximizeMinimize}
                />
              </HoverCardTrigger>
              <HoverCardContent className="mr-5 p-1" side="right">
                Minimize
              </HoverCardContent>
            </HoverCard>
          ) : (
            <HoverCard>
              <HoverCardTrigger asChild>
                <Maximize
                  className="ml-2 mr-2 cursor-pointer text-yellow-500 hover:text-yellow-600"
                  size={20}
                  onClick={handleMaximizeMinimize}
                />
              </HoverCardTrigger>
              <HoverCardContent className="mr-5 p-1" side="right">
                Maximize
              </HoverCardContent>
            </HoverCard>
          )}
        </TabsList>
        <div className="relative min-h-0 w-full flex-1 overflow-hidden">
          <AnimatePresence
            custom={slideDirection}
            mode="wait"
            initial={false}
          >
            {activeTab === "description" && (
              <motion.div
                key="description"
                variants={tabVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="absolute inset-x-0 top-0 bottom-3 w-full"
              >
                <TabsContent
                  value="description"
                  forceMount
                  className="h-full m-0"
                >
                  <QuestionData code={code} language={language} />
                </TabsContent>
              </motion.div>
            )}
            {activeTab === "editorial" && (
              <motion.div
                key="editorial"
                variants={tabVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="absolute inset-x-0 top-0 bottom-3 w-full"
              >
                <TabsContent
                  value="editorial"
                  forceMount
                  className="h-full m-0"
                >
                  <QuestionEditorial />
                </TabsContent>
              </motion.div>
            )}
            {activeTab === "results" && (
              <motion.div
                key="results"
                variants={tabVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="absolute inset-x-0 top-0 bottom-3 w-full"
              >
                <TabsContent value="results" forceMount className="h-full m-0">
                  <QuestionCodeResults />
                </TabsContent>
              </motion.div>
            )}
            {activeTab === "submissions" && (
              <motion.div
                key="submissions"
                variants={tabVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="absolute inset-x-0 top-0 bottom-3 w-full"
              >
                <TabsContent
                  value="submissions"
                  forceMount
                  className="h-full m-0"
                >
                  <SubmissionTabs />
                </TabsContent>
              </motion.div>
            )}
            {activeTab === "discussion" && (
              <motion.div
                key="discussion"
                variants={tabVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="absolute inset-x-0 top-0 bottom-3 w-full"
              >
                <TabsContent
                  value="discussion"
                  forceMount
                  className="h-full m-0"
                >
                  <DiscussionSection />
                </TabsContent>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Tabs>
    </div>
  );
};

export default QuestionTabs;
