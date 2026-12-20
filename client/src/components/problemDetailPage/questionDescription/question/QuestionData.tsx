"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useProblemStore } from "@/features/problemStore";
import {
  ChartNoAxesCombined,
  CircleCheckBig,
  Lightbulb,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import HintsDialog from "../dialogBoxes/hints/HintsDialog";
import StatsDialog from "../dialogBoxes/StatsDialog";
import { formatCount } from "@/services/countService";
import { useSocket } from "@/context/socketContext";
import { QuestionDataSkeleton } from "./QuestionDataSkeleton";

type QuestionDataProps = { code: string; language: string };

type ProblemDetails = {
  id?: number;
  title: string;
  description: string;
  difficulty: "easy" | "medium" | "hard";
  tags: string[];
  constraints: string[];
  solved: boolean;
  examples: {
    id: number;
    input: string;
    output: string;
    explanation: string;
  }[];
  hints: string[];
  testCases: { input: string; expectedOutput: string }[];
  problemStats: {
    totalAttempts: number;
    totalSolved: number;
    acceptanceRate: number;
  };
  userReaction?: "like" | "dislike" | null;
  likes?: number;
  dislikes?: number;
};

// Tinted pill per difficulty. Light and dark variants are separate so the text
// keeps enough contrast on both themes.
const DIFFICULTY_STYLES: Record<ProblemDetails["difficulty"], string> = {
  easy: "bg-green-500/10 text-green-600 dark:text-green-400",
  medium: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400",
  hard: "bg-red-500/10 text-red-600 dark:text-red-400",
};

// Shared look of every small action chip in the meta row.
const CHIP_CLASS =
  "inline-flex h-7 items-center gap-1.5 rounded-full border border-black/10 dark:border-white/10 px-3 text-[12.5px] text-muted-foreground transition-colors hover:border-black/25 dark:hover:border-white/25 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-glow disabled:cursor-not-allowed disabled:opacity-70";

// The description is stored as one string. Each sentence is shown as its own
// paragraph. Splitting only happens at ". " / "! " / "? " followed by a capital
// letter, a digit or an opening quote/bracket, so decimals ("1.5") and
// abbreviations ("e.g. nums") stay intact.
const splitDescription = (text: string): string[] =>
  text
    .split(/\n+/)
    .flatMap((block) => block.split(/(?<=[.!?])\s+(?=[A-Z0-9`"'(\[])/))
    .map((sentence) => sentence.trim())
    .filter(Boolean);

const QuestionData: React.FC<QuestionDataProps> = ({ code, language }) => {
  const searchParams = useSearchParams();
  const problemTitle = searchParams.get("title");

  const {
    getProblemByTitle,
    reactToProblem,
    isReacting,
    problem: storeProblem,
    applyRemoteProblemReaction,
    resetHints,
  } = useProblemStore();

  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hintsOpen, setHintsOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);

  const { socket } = useSocket();

  useEffect(() => {
    // Switching problems (arrows / problem list) only changes ?title= on the
    // same page, so this component is NOT remounted and this effect is the
    // only place that can bring its state back to "loading a new problem".
    // `cancelled` makes sure a slow response for a problem the user has
    // already left can never overwrite the one they are on now
    let cancelled = false;

    const fetchProblemDetails = async () => {
      if (!problemTitle) {
        setError("Title is required");
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const problemDetails = await getProblemByTitle(problemTitle);
        if (!cancelled) setProblem(problemDetails as ProblemDetails);
      } catch (error) {
        if (!cancelled) {
          setError(
            error instanceof Error ? error.message : "Failed to load problem",
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    fetchProblemDetails();
    resetHints();

    return () => {
      cancelled = true;
    };
  }, [problemTitle, getProblemByTitle, resetHints]);

  useEffect(() => {
    if (!socket || !storeProblem?.id) return;
    const problemId = storeProblem.id;
    socket.emit("problem:join", problemId);

    const handleReactionUpdate = (payload: {
      problemId: number;
      likes: number;
      dislikes: number;
    }) => {
      applyRemoteProblemReaction(payload);
    };

    socket.on("problem:reaction:updated", handleReactionUpdate);
    return () => {
      socket.emit("problem:leave", problemId);
      socket.off("problem:reaction:updated", handleReactionUpdate);
    };
  }, [socket, storeProblem?.id, applyRemoteProblemReaction]);

  useEffect(() => {
    const keyboardShortcut = (e: KeyboardEvent) => {
      if (
        e.altKey &&
        (e.key === "h" || e.key === "H") &&
        !isLoading &&
        problem
      ) {
        e.preventDefault();
        setHintsOpen(true);
      }
    };
    window.addEventListener("keydown", keyboardShortcut);
    return () => window.removeEventListener("keydown", keyboardShortcut);
  }, [isLoading, problem]);

  const handleReaction = async (action: "like" | "dislike") => {
    if (!problemTitle || !storeProblem || isReacting) return;
    try {
      await reactToProblem(problemTitle, action);
    } catch (error) {
      console.error("Reaction failed:", error);
    }
  };

  if (error) {
    return <div className="p-6 text-center text-red-500">{error}</div>;
  }

  return (
    <div className="h-full w-full overflow-y-auto">
      {isLoading ? (
        <QuestionDataSkeleton />
      ) : !problem ? (
        <div className="p-6 text-center text-red-500">Problem not found.</div>
      ) : (
        <div className="px-6 pb-10 pt-5">
          {/* Title */}
          <div className="flex flex-row items-start justify-between gap-4">
            <h1 className="text-[25px] font-bold leading-tight tracking-tight">
              {problem.id}. {problem.title}
            </h1>
            {problem.solved && (
              <div className="mt-1.5 flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand">
                <CircleCheckBig className="h-4 w-4" />
                <span>Solved</span>
              </div>
            )}
          </div>

          {/* Difficulty, tags and actions */}
          <div className="mt-4 flex flex-row flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold capitalize ${DIFFICULTY_STYLES[problem.difficulty]}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {problem.difficulty}
            </span>

            {problem.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center rounded-md bg-secondary px-2.5 py-0.5 text-[12.5px] text-muted-foreground"
              >
                {tag}
              </span>
            ))}

            {/* This group always moves to the next line together if it
                doesn't fit */}
            <div className="ml-auto flex shrink-0 flex-row items-center gap-2">
              <Dialog open={hintsOpen} onOpenChange={setHintsOpen}>
                <DialogTrigger asChild>
                  <button
                    type="button"
                    className={CHIP_CLASS}
                    data-hint-trigger
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-yellow-400" />
                    Hint
                    <kbd className="ml-0.5 rounded border border-black/20 dark:border-white/20 px-1 font-mono text-[10.5px] leading-4 text-muted-foreground">
                      Alt H
                    </kbd>
                  </button>
                </DialogTrigger>

                {hintsOpen && (
                  <HintsDialog
                    problemTitle={problem.title}
                    problemDescription={problem.description}
                    userCode={code}
                    language={language}
                  />
                )}
              </Dialog>

              <button
                type="button"
                onClick={() => handleReaction("like")}
                disabled={isReacting}
                aria-pressed={storeProblem?.userReaction === "like"}
                aria-label="Like problem"
                className={`${CHIP_CLASS} ${
                  storeProblem?.userReaction === "like"
                    ? "border-brand-glow bg-brand-muted text-brand"
                    : ""
                }`}
              >
                <ThumbsUp
                  className={`h-3.5 w-3.5 transition-all duration-150 ${
                    storeProblem?.userReaction === "like"
                      ? "scale-110 [fill:var(--brand-glow)]"
                      : ""
                  }`}
                />
                {formatCount(storeProblem?.likes ?? 0)}
              </button>

              <button
                type="button"
                onClick={() => handleReaction("dislike")}
                disabled={isReacting}
                aria-pressed={storeProblem?.userReaction === "dislike"}
                aria-label="Dislike problem"
                className={`${CHIP_CLASS} ${
                  storeProblem?.userReaction === "dislike"
                    ? "border-red-500/30 bg-red-500/10 text-red-500"
                    : ""
                }`}
              >
                <ThumbsDown
                  className={`h-3.5 w-3.5 transition-all duration-150 ${
                    storeProblem?.userReaction === "dislike"
                      ? "scale-110 fill-red-500/30"
                      : ""
                  }`}
                />
                {formatCount(storeProblem?.dislikes ?? 0)}
              </button>

              <Dialog open={statsOpen} onOpenChange={setStatsOpen}>
                <DialogTrigger asChild>
                  <button
                    type="button"
                    className={CHIP_CLASS}
                    aria-label="Problem statistics"
                  >
                    <ChartNoAxesCombined className="h-3.5 w-3.5" />
                    Stats
                  </button>
                </DialogTrigger>

                {statsOpen && (
                  <StatsDialog
                    title={problem.title}
                    stats={problem.problemStats}
                  />
                )}
              </Dialog>
            </div>
          </div>

          {/* Description */}
          <div className="mt-5 max-w-[70ch]">
            {splitDescription(problem.description).map((sentence, index) => (
              <p
                key={index}
                className="my-2.5 text-[15px] leading-7 text-foreground"
              >
                {sentence}
              </p>
            ))}
          </div>

          {/* Examples */}
          {problem.examples.length > 0 && (
            <section className="mt-8">
              <h3 className="mb-3 text-base font-semibold">Examples</h3>
              <div className="flex flex-col gap-3">
                {problem.examples.map((example, index) => (
                  <div
                    key={example.id}
                    className="rounded-xl border border-black/10 dark:border-white/10 bg-secondary p-4"
                  >
                    <p className="mb-2.5 text-[13.5px] font-semibold">
                      Example {index + 1}
                    </p>
                    <dl className="grid grid-cols-[88px_1fr] gap-x-3 gap-y-1.5 text-[13.5px]">
                      <dt className="text-muted-foreground">Input</dt>
                      <dd className="break-words font-mono text-[13px]">
                        {example.input}
                      </dd>
                      <dt className="text-muted-foreground">Output</dt>
                      <dd className="break-words font-mono text-[13px]">
                        {example.output}
                      </dd>
                      {example.explanation && (
                        <>
                          <dt className="text-muted-foreground">Explanation</dt>
                          <dd className="text-muted-foreground">
                            {example.explanation}
                          </dd>
                        </>
                      )}
                    </dl>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Constraints */}
          {problem.constraints && problem.constraints.length > 0 && (
            <section className="mt-8">
              <h3 className="mb-3 text-base font-semibold">Constraints</h3>
              <ul className="flex flex-col gap-1.5">
                {problem.constraints.map((constraint, index) => (
                  <li key={index} className="flex items-start gap-2.5 text-sm">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground opacity-60" />
                    <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[13px]">
                      {constraint}
                    </code>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
};

export default QuestionData;
