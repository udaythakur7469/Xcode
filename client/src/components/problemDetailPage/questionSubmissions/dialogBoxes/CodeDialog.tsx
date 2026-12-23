import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Submission } from "@/features/submissionStore";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import { Check, ChevronLeft, ChevronRight, Clipboard, X } from "lucide-react";
import { toast } from "sonner";
import {
  SubmissionStatusPill,
  formatExactDate,
  formatMemory,
  formatRelativeDate,
} from "../submissionTable/submissionFormat";

type CodeDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  submission: Submission | null;
  // Step through the submissions of the current page without closing the
  // dialog. The buttons and the left / right arrow keys are disabled when the
  // matching handler is not passed.
  onPrevious?: () => void;
  onNext?: () => void;
};

const CodeDialog: React.FC<CodeDialogProps> = ({
  isOpen,
  onClose,
  submission,
  onPrevious,
  onNext,
}) => {
  const [isCopied, setIsCopied] = useState(false);

  // A new submission starts with the copy button in its default state
  useEffect(() => {
    setIsCopied(false);
  }, [submission?.id]);

  const handleCopyCode = () => {
    if (!submission?.code) return;
    navigator.clipboard
      .writeText(submission.code)
      .then(() => {
        setIsCopied(true);
        toast.success("Code copied to clipboard");

        // Reset the copied state after 2 seconds
        setTimeout(() => {
          setIsCopied(false);
        }, 2000);
      })
      .catch((err) => {
        toast.error("Could not copy code to clipboard");
        console.error("Failed to copy: ", err);
      });
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowLeft" && onPrevious) {
      event.preventDefault();
      onPrevious();
    } else if (event.key === "ArrowRight" && onNext) {
      event.preventDefault();
      onNext();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        aria-describedby={undefined}
        onKeyDown={handleKeyDown}
        className="max-w-3xl gap-0 overflow-hidden p-0 sm:rounded-xl"
      >
        {!submission ? (
          <>
            <DialogTitle className="px-5 py-4 text-base font-semibold">
              Code submission
            </DialogTitle>
            <div className="px-5 pb-5 text-sm text-muted-foreground">
              No submission data available.
            </div>
          </>
        ) : (
          <>
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-black/10 dark:border-white/10 px-5 py-3.5">
              <div className="min-w-0">
                <DialogTitle className="truncate text-base font-semibold">
                  {submission.problem?.title || "Code submission"}
                </DialogTitle>
                <p
                  className="text-xs text-muted-foreground"
                  title={formatExactDate(submission.createdAt)}
                >
                  {submission.user?.name ? `${submission.user.name} · ` : ""}
                  {formatRelativeDate(submission.createdAt)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={onPrevious}
                  disabled={!onPrevious}
                  aria-label="Previous submission"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  disabled={!onNext}
                  aria-label="Next submission"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                >
                  <ChevronRight size={18} />
                </button>
                <DialogClose
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  <X size={18} />
                </DialogClose>
              </div>
            </div>

            {/* Result summary */}
            <div className="grid grid-cols-2 gap-px border-b border-black/10 dark:border-white/10 bg-black/10 dark:bg-white/10 sm:grid-cols-4">
              <div className="bg-background px-5 py-3">
                <p className="text-xs text-muted-foreground">Status</p>
                <div className="mt-1">
                  <SubmissionStatusPill status={submission.status} />
                </div>
              </div>
              <div className="bg-background px-5 py-3">
                <p className="text-xs text-muted-foreground">Runtime</p>
                <p className="mt-1 text-sm font-semibold">
                  {submission.runtime} ms
                </p>
              </div>
              <div className="bg-background px-5 py-3">
                <p className="text-xs text-muted-foreground">Memory</p>
                <p className="mt-1 text-sm font-semibold">
                  {formatMemory(submission.memory)}
                </p>
              </div>
              <div className="bg-background px-5 py-3">
                <p className="text-xs text-muted-foreground">Test cases</p>
                <p className="mt-1 text-sm font-semibold">
                  {submission.testCasesPassed}/{submission.totalTestCases}
                </p>
              </div>
            </div>

            {/* Code */}
            <div className="relative bg-[#1e1e1e]">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-xs text-muted-foreground">
                <span>{submission.language}</span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  aria-label="Copy code"
                  className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors hover:bg-white/10 ${
                    isCopied ? "text-brand" : "hover:text-foreground"
                  }`}
                >
                  {isCopied ? <Check size={14} /> : <Clipboard size={14} />}
                  {isCopied ? "Copied" : "Copy"}
                </button>
              </div>
              <div className="max-h-[50vh] overflow-auto">
                <SyntaxHighlighter
                  language={submission.language.toLowerCase()}
                  style={vscDarkPlus}
                  showLineNumbers
                  lineNumberStyle={{ minWidth: "2.5em", opacity: 0.5 }}
                  customStyle={{
                    margin: 0,
                    borderRadius: 0,
                    padding: "14px 16px",
                    fontSize: "13px",
                    lineHeight: 1.65,
                    background: "transparent",
                  }}
                >
                  {submission.code || "No code available"}
                </SyntaxHighlighter>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default CodeDialog;
