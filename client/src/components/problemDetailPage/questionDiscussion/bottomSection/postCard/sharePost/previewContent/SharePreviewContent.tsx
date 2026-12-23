"use client";

import React from "react";
import { prepareShareMarkdown } from "@/lib/share/previewMarkdown";
import PostMarkdownPreview from "@/components/problemDetailPage/questionDiscussion/middleSection/dialogBox/postBox/postEditor/postMarkdownPreview/PostMarkdownPreview";

type SharePreviewContentProps = {
  content: string;
  // true: the markdown source as written. false: the rendered markdown.
  showRaw: boolean;
};

const SharePreviewContent: React.FC<SharePreviewContentProps> = ({
  content,
  showRaw,
}) => {
  return (
    <div className="flex-1 overflow-y-auto px-5 py-3 min-h-0">
      {showRaw ? (
        <pre className="text-xs font-mono text-muted-foreground whitespace-pre-wrap break-words leading-relaxed">
          {content}
        </pre>
      ) : (
        <PostMarkdownPreview markdown={prepareShareMarkdown(content)} />
      )}
    </div>
  );
};

export default SharePreviewContent;
