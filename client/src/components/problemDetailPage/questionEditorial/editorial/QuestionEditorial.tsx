import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useProblemStore } from "@/features/problemStore";
import ReactPlayer from "react-player";
import { EditorialLanguage } from "../tabs/CodeTabs";
import ApproachSection from "./ApproachSection";
import { QuestionEditorialSkeleton } from "./QuestionEditorialSkeleton";

interface EditorialData {
  id: number;
  problemId: number;
  problemTitle?: string; // Optional field for when you include problem title
  videoUrl: string;

  // Brute Force approach
  bruteForceTitle: string;
  bruteForceIntuition: string;
  bruteForceAlgorithm: string;
  bruteForceCodeCpp: string;
  bruteForceCodeJs: string;
  bruteForceCodePython: string;
  bruteForceCodeJava: string;
  bruteForceTimeComplexity: string;
  bruteForceSpaceComplexity: string;

  // Better approach
  betterTitle: string;
  betterIntuition: string;
  betterAlgorithm: string;
  betterCodeCpp: string;
  betterCodeJs: string;
  betterCodePython: string;
  betterCodeJava: string;
  betterTimeComplexity: string;
  betterSpaceComplexity: string;

  // Optimal approach
  optimalTitle: string;
  optimalIntuition: string;
  optimalAlgorithm: string;
  optimalCodeCpp: string;
  optimalCodeJs: string;
  optimalCodePython: string;
  optimalCodeJava: string;
  optimalTimeComplexity: string;
  optimalSpaceComplexity: string;
}

type ApproachKey = "brute" | "better" | "optimal";

type QuestionEditorialProps = {};

const QuestionEditorial: React.FC<QuestionEditorialProps> = () => {
  const searchParams = useSearchParams();
  const problemTitle = searchParams.get("title");
  const { getEditorialsByTitle } = useProblemStore();
  const [editorial, setEditorial] = useState<EditorialData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // One language selection shared by the code block of every approach
  const [language, setLanguage] = useState<EditorialLanguage>("cpp");
  const [activeApproach, setActiveApproach] = useState<ApproachKey>("brute");

  const scrollRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Partial<Record<ApproachKey, HTMLElement | null>>>(
    {},
  );

  useEffect(() => {
    // Same reasoning as QuestionData: switching problems only changes
    // ?title= on the same page, so this effect has to put the panel back
    // into its loading state itself, and ignore responses for a problem the
    // user has already left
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
        const editorialDetails = await getEditorialsByTitle(problemTitle);
        // The store still declares an older editorial shape, so the response is
        // narrowed to the fields this component actually receives
        if (!cancelled)
          setEditorial(editorialDetails as unknown as EditorialData);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load the editorial",
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchProblemDetails();

    return () => {
      cancelled = true;
    };
  }, [problemTitle, getEditorialsByTitle]);

  // The three approaches share one shape, so they are described once here and
  // rendered by a single component instead of three copy-pasted blocks.
  const approaches = useMemo(() => {
    if (!editorial) return [];
    return [
      {
        key: "brute" as const,
        title: editorial.bruteForceTitle,
        intuition: editorial.bruteForceIntuition,
        algorithm: editorial.bruteForceAlgorithm,
        cppCode: editorial.bruteForceCodeCpp,
        jsCode: editorial.bruteForceCodeJs,
        pythonCode: editorial.bruteForceCodePython,
        javaCode: editorial.bruteForceCodeJava,
        timeComplexity: editorial.bruteForceTimeComplexity,
        spaceComplexity: editorial.bruteForceSpaceComplexity,
      },
      {
        key: "better" as const,
        title: editorial.betterTitle,
        intuition: editorial.betterIntuition,
        algorithm: editorial.betterAlgorithm,
        cppCode: editorial.betterCodeCpp,
        jsCode: editorial.betterCodeJs,
        pythonCode: editorial.betterCodePython,
        javaCode: editorial.betterCodeJava,
        timeComplexity: editorial.betterTimeComplexity,
        spaceComplexity: editorial.betterSpaceComplexity,
      },
      {
        key: "optimal" as const,
        title: editorial.optimalTitle,
        intuition: editorial.optimalIntuition,
        algorithm: editorial.optimalAlgorithm,
        cppCode: editorial.optimalCodeCpp,
        jsCode: editorial.optimalCodeJs,
        pythonCode: editorial.optimalCodePython,
        javaCode: editorial.optimalCodeJava,
        timeComplexity: editorial.optimalTimeComplexity,
        spaceComplexity: editorial.optimalSpaceComplexity,
      },
    ];
  }, [editorial]);

  // Keeps the sticky switcher in step with the section that is currently
  // at the top of the scroll area
  useEffect(() => {
    const root = scrollRef.current;
    if (!root || approaches.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const topMost = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
          )[0];
        if (topMost) {
          setActiveApproach(
            topMost.target.getAttribute("data-approach") as ApproachKey,
          );
        }
      },
      { root, rootMargin: "-10% 0px -70% 0px", threshold: 0 },
    );

    approaches.forEach((approach) => {
      const element = sectionRefs.current[approach.key];
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, [approaches]);

  const scrollToApproach = (key: ApproachKey) => {
    setActiveApproach(key);
    sectionRefs.current[key]?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <div ref={scrollRef} className="h-full w-full overflow-y-auto">
      {isLoading ? (
        <QuestionEditorialSkeleton />
      ) : error ? (
        <div className="p-6 text-center text-red-500">{error}</div>
      ) : !editorial ? (
        <div className="p-6 text-center text-red-500">Editorial not found.</div>
      ) : (
        <>
          {/* Sticky approach switcher */}
          <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-black/10 dark:border-white/10 bg-background px-6 py-2 backdrop-blur">
            <div
              className="inline-flex gap-0.5 rounded-lg bg-secondary p-0.5"
              role="tablist"
              aria-label="Solution approaches"
            >
              {approaches.map((approach, index) => (
                <button
                  key={approach.key}
                  type="button"
                  role="tab"
                  aria-selected={activeApproach === approach.key}
                  onClick={() => scrollToApproach(approach.key)}
                  className={`max-w-[12rem] truncate rounded-md px-3 py-1 text-[13px] font-medium transition-all ${
                    activeApproach === approach.key
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {index + 1}. {approach.title}
                </button>
              ))}
            </div>
          </div>

          <div className="px-6 pb-12 pt-5">
            <h1 className="text-[25px] font-bold leading-tight tracking-tight">
              {editorial.problemId}. {editorial.problemTitle}
            </h1>

            {/* Video solution */}
            {editorial.videoUrl && (
              <section className="mt-6">
                <h2 className="mb-3 text-base font-semibold">Video solution</h2>
                <div className="aspect-video w-full overflow-hidden rounded-xl border border-black/10 dark:border-white/10 bg-black">
                  <ReactPlayer
                    url={editorial.videoUrl}
                    controls={true}
                    height="100%"
                    width="100%"
                  />
                </div>
              </section>
            )}

            {/* Solution article */}
            <h2 className="mb-1 mt-8 text-base font-semibold">
              Solution article
            </h2>

            {approaches.map((approach, index) => (
              <div key={approach.key}>
                {index > 0 && (
                  <div className="my-8 h-px bg-black/10 dark:bg-white/10" />
                )}
                <div className={index === 0 ? "mt-4" : ""}>
                  <ApproachSection
                    sectionId={`editorial-approach-${approach.key}`}
                    registerRef={(element) => {
                      sectionRefs.current[approach.key] = element;
                      element?.setAttribute("data-approach", approach.key);
                    }}
                    index={index + 1}
                    title={approach.title}
                    recommended={approach.key === "optimal"}
                    intuition={approach.intuition}
                    algorithm={approach.algorithm}
                    cppCode={approach.cppCode}
                    jsCode={approach.jsCode}
                    pythonCode={approach.pythonCode}
                    javaCode={approach.javaCode}
                    timeComplexity={approach.timeComplexity}
                    spaceComplexity={approach.spaceComplexity}
                    language={language}
                    onLanguageChange={setLanguage}
                  />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default QuestionEditorial;
