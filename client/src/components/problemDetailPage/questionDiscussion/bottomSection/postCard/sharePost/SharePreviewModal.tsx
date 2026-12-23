"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Check, Copy, ArrowLeft } from "lucide-react";
import { ShareWarning, SmartSharePlatform } from "@/types/share";
import { copyToClipboard } from "@/lib/share/shareUtils";
import { usePreviewWarnings } from "@/hooks/usePreviewWarnings";
import PreviewWarningsList from "./previewWarnings/PreviewWarningsList";
import PreviewWarningsToggle from "./previewWarnings/PreviewWarningsToggle";
import SharePreviewContent from "./previewContent/SharePreviewContent";

type SharePreviewModalProps = {
  isOpen: boolean;
  onClose: () => void;
  platform: SmartSharePlatform;
  content: string;
  warnings: ShareWarning[];
  // Medium-specific: auto-open toggle
  showAutoOpenOption?: boolean;
};

const PLATFORM_LABELS: Record<SmartSharePlatform, string> = {
  medium: "Medium",
  blog: "Blog Post",
  notion: "Notion Notes",
  discussion: "Discussion",
};

const SharePreviewModal: React.FC<SharePreviewModalProps> = ({
  isOpen,
  onClose,
  platform,
  content,
  warnings,
  showAutoOpenOption = false,
}) => {
  const [copied, setCopied] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [autoOpen, setAutoOpen] = useState(true);

  const {
    remainingWarnings,
    warningCount,
    hasWarnSeverity,
    showWarnings,
    toggleWarnings,
    dismissWarning,
  } = usePreviewWarnings(platform, warnings);

  const handleCopy = async () => {
    await copyToClipboard(content);
    setCopied(true);

    if (showAutoOpenOption && autoOpen) {
      window.open("https://medium.com/new-story", "_blank");
    }

    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col gap-0 p-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="px-5 pt-5 pb-3 border-b shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft size={14} />
              Back
            </button>
            <span className="text-muted-foreground">/</span>
            <DialogTitle className="text-base font-semibold">
              {PLATFORM_LABELS[platform]} Preview
            </DialogTitle>
          </div>
        </DialogHeader>

        {/* Warnings (hidden until the toggle button is used) */}
        <PreviewWarningsList
          isOpen={showWarnings}
          warnings={remainingWarnings}
          onDismiss={dismissWarning}
        />

        {/* Raw/Rendered toggle */}
        <div className="px-5 py-2 border-b shrink-0 flex flex-wrap items-center gap-x-2 gap-y-1">
          <button
            onClick={() => setShowRaw(false)}
            className={`text-xs px-2.5 py-1 rounded transition-colors ${
              !showRaw
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Preview
          </button>
          <button
            onClick={() => setShowRaw(true)}
            className={`text-xs px-2.5 py-1 rounded transition-colors ${
              showRaw
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Raw
          </button>
          <PreviewWarningsToggle
            count={warningCount}
            hasWarnSeverity={hasWarnSeverity}
            isShown={showWarnings}
            onToggle={toggleWarnings}
          />
          <span className="ml-auto text-xs text-muted-foreground">
            {content.length.toLocaleString()} chars
          </span>
        </div>

        {/* Content */}
        <SharePreviewContent content={content} showRaw={showRaw} />

        {/* Footer */}
        <div className="px-5 pb-5 pt-3 border-t shrink-0 space-y-3">
          {/* Medium auto-open toggle */}
          {showAutoOpenOption && (
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <div
                onClick={() => setAutoOpen((v) => !v)}
                className={`w-8 h-4 rounded-full transition-colors relative ${
                  autoOpen ? "bg-blue-500" : "bg-secondary"
                }`}
              >
                <div
                  className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${
                    autoOpen ? "translate-x-4" : "translate-x-0.5"
                  }`}
                />
              </div>
              <span className="text-sm text-muted-foreground">
                Open Medium editor after copy
              </span>
            </label>
          )}

          <div className="flex items-center gap-2">
            <Button
              onClick={handleCopy}
              className="flex-1 gap-2"
              variant={copied ? "outline" : "secondary"}
            >
              {copied ? (
                <>
                  <Check size={15} color="#22C55E" strokeWidth={3} />
                  <span className="text-green-500">Copied!</span>
                </>
              ) : (
                <>
                  <Copy size={15} />
                  {showAutoOpenOption && autoOpen
                    ? "Copy & Open Medium"
                    : "Copy to Clipboard"}
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SharePreviewModal;
