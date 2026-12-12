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
import { Badge } from "@/components/ui/badge";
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
        if (!cancelled) setProblem(problemDetails);
      } catch (error: any) {
        if (!cancelled) setError(error.message);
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
    return <div className="text-red-500 text-center">{error}</div>;
  }

  return (
    <div className="h-full w-full overflow-y-auto">
      {isLoading ? (
        <QuestionDataSkeleton />
      ) : error ? (
        <div className="text-red-500 text-center">{error}</div>
      ) : !problem ? (
        <div className="text-red-500 text-center">Problem not found.</div>
      ) : (
        <div>
          {/* Title */}
          <div className="h-full w-full flex flex-row justify-between items-center bg-background p-2">
            <div className="flex items-center ml-1">
              <p className="text-5xl">{problem.id}. </p>
              <p className="text-5xl">{problem.title}</p>
            </div>
            <div className="px-2">
              {problem.solved && (
                <div className="flex flex-row items-center text-md">
                  <p>Solved</p>
                  <CircleCheckBig className="text-green-500 ml-1 h-4 w-4" />
                </div>
              )}
            </div>
          </div>

          {/* Difficulty Badge, Tags, Hints, Reactions */}
          <div className="flex flex-row items-center flex-wrap gap-2 px-4 py-2">
            <Badge
              variant="secondary"
              className="px-3 py-1 flex items-center cursor-default"
            >
              <p
                className={`cursor-default ${
                  problem.difficulty === "easy"
                    ? "text-green-500"
                    : problem.difficulty === "medium"
                      ? "text-yellow-400"
                      : "text-red-500"
                }`}
              >
                {problem.difficulty}
              </p>
            </Badge>

            {problem.tags.map((tag, index) => (
              <Badge
                key={index}
                variant="secondary"
                className="px-3 py-1 flex items-center cursor-default"
              >
                {tag}
              </Badge>
            ))}

            {/* This group always moves to next line together if it doesn't fit */}
            <div className="flex flex-row items-center gap-2 flex-shrink-0 pt-1">
              <Dialog open={hintsOpen} onOpenChange={setHintsOpen}>
                <DialogTrigger asChild>
                  <Badge
                    variant="secondary"
                    className="px-3 py-1 flex items-center cursor-pointer"
                    data-hint-trigger
                    onClick={() => setHintsOpen(true)}
                  >
                    <Lightbulb className="h-4 w-4 mr-1 text-yellow-400" />
                    Hint
                  </Badge>
                </DialogTrigger>

                {/* ── CHANGED: pass code, language, title, description ── */}
                {hintsOpen && (
                  <HintsDialog
                    problemTitle={problem.title}
                    problemDescription={problem.description}
                    userCode={code}
                    language={language}
                  />
                )}
              </Dialog>

              <Badge
                variant="secondary"
                onClick={() => handleReaction("like")}
                className={`px-3 py-1 flex items-center transition-all duration-150 ${
                  isReacting
                    ? "opacity-70 cursor-not-allowed"
                    : "cursor-pointer hover:opacity-80"
                }`}
              >
                <ThumbsUp
                  className={`h-4 w-4 mr-1 transition-all duration-150 ${
                    storeProblem?.userReaction === "like"
                      ? "text-green-600 fill-green-600 scale-110"
                      : ""
                  }`}
                />
                {formatCount(storeProblem?.likes ?? 0)}
              </Badge>

              <Badge
                variant="secondary"
                onClick={() => handleReaction("dislike")}
                className={`px-3 py-1 flex items-center transition-all duration-150 ${
                  isReacting
                    ? "opacity-70 cursor-not-allowed"
                    : "cursor-pointer hover:opacity-80"
                }`}
              >
                <ThumbsDown
                  className={`h-4 w-4 mr-1 transition-all duration-150 ${
                    storeProblem?.userReaction === "dislike"
                      ? "text-red-600 fill-red-600 scale-110"
                      : ""
                  }`}
                />
                {formatCount(storeProblem?.dislikes ?? 0)}
              </Badge>

              <Dialog open={statsOpen} onOpenChange={setStatsOpen}>
                <DialogTrigger asChild>
                  <Badge
                    variant="secondary"
                    className="px-2 py-1 flex items-center ml-1 cursor-pointer hover:opacity-80"
                    onClick={() => setStatsOpen(true)}
                  >
                    <ChartNoAxesCombined className="h-5 w-5" />
                  </Badge>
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
          <div className="ml-4 mr-4 mt-4">
            {problem.description
              .split(".")
              .filter((sentence) => sentence.trim() !== "")
              .map((sentence, index) => (
                <p key={index} className="mb-2">
                  {sentence.trim()}.
                </p>
              ))}
          </div>

          {/* Examples */}
          <div className="ml-4 mr-4 mt-8">
            <h3 className="text-xl font-semibold mb-4">Examples:</h3>
            {problem.examples.map((example, index) => (
              <div
                key={example.id}
                className="mb-4 bg-secondary rounded-md py-2"
              >
                <p className="font-bold text-md ml-4">Example {index + 1}:</p>
                <div className="p-4 rounded-lg mt-2">
                  <p className="text-md">
                    <span className="font-bold">Input:</span> {example.input}
                  </p>
                  <p className="text-md mt-2">
                    <span className="font-bold">Output:</span> {example.output}
                  </p>
                  {example.explanation && (
                    <p className="text-md mt-2">
                      <span className="font-bold">Explanation:</span>{" "}
                      {example.explanation}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Constraints */}
          {problem.constraints && problem.constraints.length > 0 && (
            <div className="ml-4 mr-4 mt-8 mb-4">
              <h3 className="text-xl font-semibold mb-4">Constraints:</h3>
              <ul className="list-disc list-inside space-y-1">
                {problem.constraints.map((constraint, index) => (
                  <li key={index} className="text-md font-mono">
                    {constraint}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="h-[10px]" />
        </div>
      )}
    </div>
  );
};

export default QuestionData;
