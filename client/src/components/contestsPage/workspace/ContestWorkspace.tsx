"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { useContestStore } from "@/features/contestStore";
import { useSubmissionStore } from "@/features/submissionStore";
import ProblemRail from "./ProblemRail";
import WorkspaceNavbar from "./WorkspaceNavbar";
import ContestCodeEditor from "./ContestCodeEditor";
import ContestEndedOverlay from "./ContestEndedOverlay";
import { useWorkspaceTimer } from "./useWorkspaceTimer";
import { useWorkspaceLiveRank } from "./useWorkspaceLiveRank";

const DEFAULT_LANGUAGE = "cpp";

// A request the server refused outright (contest ended, cooldown, not
// registered…) comes back as { error, code } rather than a judge result.
function contestRejection(
  result: unknown,
): { code: string; error: string } | null {
  if (!result || typeof result !== "object") return null;
  const { code, error } = result as { code?: unknown; error?: unknown };
  return typeof code === "string" && typeof error === "string"
    ? { code, error }
    : null;
}

function draftKey(contestId: number, label: string, language: string) {
  return `xcode_contest_draft:${contestId}:${label}:${language}`;
}

export default function ContestWorkspace() {
  const router = useRouter();
  const params = useParams();
  const slug = params.slug as string;

  const { activeContest, workspace, fetchContestBySlug, fetchWorkspace } =
    useContestStore();
  const {
    runCode,
    submitCode,
    isRunningCode,
    isSubmittingCode,
    submitCodeResult,
    runCodeResult,
  } = useSubmissionStore();

  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState(DEFAULT_LANGUAGE);
  const [solved] = useState<Set<string>>(new Set());
  const [attempted, setAttempted] = useState<Set<string>>(new Set());
  const [firstToSolve, setFirstToSolve] = useState<Set<string>>(new Set());
  // Set when the user picks "Continue in practice mode" on the ended screen.
  const [choseToPractice, setChoseToPractice] = useState(false);

  const { timerLabel, contestJustEnded, markEnded } = useWorkspaceTimer(
    workspace?.contest.endTime,
  );

  // Distinguishes "the contest ended while I was sitting in this
  // workspace" (wasLiveOnLoad — should still show the dramatic
  // ContestEndedOverlay + auto-return-to-lobby) from "I opened a
  // workspace for a contest that already ended a while ago" (should
  // just quietly become a practice session instead). Set once, the
  // first time workspace data arrives. See
  // CONTEST_SYSTEM_EXPLAINED.md's practice-mode notes.
  const [wasLiveOnLoad, setWasLiveOnLoad] = useState<boolean | null>(null);
  useEffect(() => {
    if (workspace && wasLiveOnLoad === null) {
      setWasLiveOnLoad(workspace.contest.status === "LIVE");
    }
  }, [workspace, wasLiveOnLoad]);

  // Over by the clock OR by the server's status — either one means no more
  // scored submissions. Practice is "over, and either I arrived after the
  // end or I chose to stay on after it".
  const contestIsOver =
    contestJustEnded || workspace?.contest.status === "ENDED";
  const practiceMode = contestIsOver && (!wasLiveOnLoad || choseToPractice);
  const showEndedOverlay =
    contestJustEnded && wasLiveOnLoad === true && !choseToPractice;

  const liveRank = useWorkspaceLiveRank(
    workspace?.contest.id,
    {
      rank: workspace?.participant.rank ?? null,
      solvedCount: workspace?.participant.solvedCount ?? 0,
      penaltyMins: workspace?.participant.penaltyMins ?? 0,
    },
    markEnded,
    // Ratings just became final — reload so the "finalizing" state clears.
    () => {
      if (workspace) fetchWorkspace(workspace.contest.id);
    },
  );

  useEffect(() => {
    if (slug) fetchContestBySlug(slug);
  }, [slug, fetchContestBySlug]);

  useEffect(() => {
    if (activeContest?.id) fetchWorkspace(activeContest.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeContest?.id]);

  useEffect(() => {
    if (workspace?.problems.length && !selectedLabel) {
      setSelectedLabel(workspace.problems[0].label);
    }
  }, [workspace, selectedLabel]);

  const selectedProblem = useMemo(
    () => workspace?.problems.find((p) => p.label === selectedLabel) ?? null,
    [workspace, selectedLabel],
  );

  useEffect(() => {
    if (!selectedProblem) return;
    const saved = localStorage.getItem(draftKey(workspace!.contest.id, selectedProblem.label, language));
    setCode(saved ?? "");
  }, [selectedProblem, language, workspace]);

  const handleCodeChange = (value: string) => {
    setCode(value);
    if (selectedProblem && workspace) {
      localStorage.setItem(
        draftKey(workspace.contest.id, selectedProblem.label, language),
        value,
      );
    }
  };

  // The ended overlay owns what happens next after a live ending — leaderboard
  // after a short countdown, or practice / the contest page if the user
  // chooses. Opening an already-ended contest (practice mode) never shows it.

  const runCodeHandler = async () => {
    if (!selectedProblem || !activeContest || showEndedOverlay) return;
    // The contest context lets the server reach the (hidden) contest problem.
    await runCode(language, code, selectedProblem.problem.title, {
      contestId: activeContest.id,
      contestProblemId: selectedProblem.id,
    });
  };

  const submitCodeHandler = async () => {
    if (!selectedProblem || !activeContest || showEndedOverlay) return;
    await submitCode(language, code, selectedProblem.problem.title, {
      contestId: activeContest.id,
      contestProblemId: selectedProblem.id,
      mode: contestIsOver ? "practice" : "contest",
    });

    const result = useSubmissionStore.getState().submitCodeResult;

    // The server's clock is the authority. If it refused because the
    // contest has ended (this tab's clock was a little behind), switch to
    // the ended state instead of leaving a confusing error on screen.
    if (contestRejection(result)?.code === "CONTEST_ENDED") {
      markEnded();
      return;
    }

    setAttempted((prev) => new Set(prev).add(selectedProblem.label));
    if (result && "isFirstAccept" in result && result.isFirstAccept) {
      setFirstToSolve((prev) => new Set(prev).add(selectedProblem.label));
    }
    if (result && "success" in result && result.success) {
      solved.add(selectedProblem.label);
    }
  };

  if (!workspace || !activeContest) {
    return (
      <div className="h-screen flex items-center justify-center text-muted-foreground">
        Loading workspace…
      </div>
    );
  }

  const rejection = contestRejection(submitCodeResult);

  return (
    <div className="h-screen flex flex-col">
      {showEndedOverlay && (
        <ContestEndedOverlay
          isSettled={workspace.contest.isSettled}
          onViewLeaderboard={() => router.push(`/contests/${slug}/leaderboard`)}
          onPractice={() => setChoseToPractice(true)}
          onBackToContest={() => router.push(`/contests/${slug}`)}
        />
      )}
      <WorkspaceNavbar
        rank={liveRank.rank}
        solvedCount={liveRank.solvedCount}
        totalProblems={workspace.problems.length}
        penaltyMins={liveRank.penaltyMins}
        contestJustEnded={showEndedOverlay}
        practiceMode={practiceMode}
        timerLabel={timerLabel}
        isRunningCode={isRunningCode}
        isSubmittingCode={isSubmittingCode}
        onExit={() => router.push(`/contests/${slug}`)}
        onRun={runCodeHandler}
        onSubmit={submitCodeHandler}
        onOpenLeaderboard={() => router.push(`/contests/${slug}/leaderboard`)}
        onOpenShortcuts={() => {}}
      />
      <div className="flex flex-1 min-h-0">
        <ProblemRail
          problems={workspace.problems}
          selectedLabel={selectedLabel}
          solved={solved}
          attempted={attempted}
          firstToSolve={firstToSolve}
          onSelect={setSelectedLabel}
        />
        <ResizablePanelGroup direction="horizontal" className="flex-1">
          <ResizablePanel defaultSize={45} minSize={25}>
            <div className="h-full overflow-y-auto p-6">
              {selectedProblem && (
                <>
                  <div className="flex items-center gap-2 mb-4">
                    <span className="w-7 h-7 rounded-md bg-muted flex items-center justify-center font-mono text-xs font-bold">
                      {selectedProblem.label}
                    </span>
                    <h2 className="text-lg font-semibold">
                      {selectedProblem.problem.title}
                    </h2>
                    <span className="text-xs font-mono text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded">
                      {selectedProblem.points} pts
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                    {selectedProblem.problem.description}
                  </p>
                  {selectedProblem.problem.constraints.length > 0 && (
                    <div className="mt-4">
                      <div className="text-xs font-semibold uppercase text-muted-foreground mb-1">
                        Constraints
                      </div>
                      <ul className="text-xs text-muted-foreground list-disc list-inside space-y-0.5">
                        {selectedProblem.problem.constraints.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel defaultSize={55} minSize={30}>
            <div className="h-full flex flex-col">
              <div className="flex-1 min-h-0">
                <ContestCodeEditor
                  code={code}
                  onChange={handleCodeChange}
                  language={language}
                />
              </div>
              {(submitCodeResult || runCodeResult) && (
                <div className="border-t p-3 text-xs font-mono max-h-40 overflow-y-auto">
                  {submitCodeResult &&
                  "success" in submitCodeResult &&
                  submitCodeResult.success ? (
                    <div className="text-emerald-500">
                      ✓ Accepted — {submitCodeResult.testCasesPassed}/
                      {submitCodeResult.totalTestCases} test cases passed
                    </div>
                  ) : submitCodeResult && "message" in submitCodeResult ? (
                    <div className="text-destructive">
                      {submitCodeResult.message}
                    </div>
                  ) : rejection ? (
                    <div className="text-amber-500">{rejection.error}</div>
                  ) : null}
                </div>
              )}
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  );
}
