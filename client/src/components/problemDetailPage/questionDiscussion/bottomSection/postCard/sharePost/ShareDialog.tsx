"use client";

import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Share2,
} from "lucide-react";
import { FullPostData } from "@/features/postStore";
import { useSearchParams } from "next/navigation";
import axios from "@/lib/axiosInstance";
import {
  SmartSharePlatform,
  SmartShareOption,
  SocialPlatform,
} from "@/types/share";
import {
  buildPostShareUrl,
  buildPostSocialUrl,
  copyToClipboard,
  openSharePopup,
} from "@/lib/share/shareUtils";
import { parsePostData } from "@/lib/share/parsePostData";
import {
  generateBlogFormat,
  generateDiscussionFormat,
  generateMediumFormat,
  generateNotionFormat,
} from "@/lib/share/formatters";
import { generateWarnings } from "@/lib/share/warnings";
import SharePreviewModal from "./SharePreviewModal";
import {
  SHARE_COPY_BUTTON_CLASS,
  SHARE_DIALOG_CONTENT_CLASS,
  SHARE_DIALOG_HEADER_CLASS,
  SHARE_DIVIDER_CLASS,
  SHARE_LABEL_CLASS,
  SHARE_LINK_BOX_CLASS,
  SMART_OPTION_CLASS,
  SOCIAL_IDLE_CLASS,
} from "@/lib/share/shareDialogTheme";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

// ── Types ─────────────────────────────────────────────────────────────────

type ShareDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  postId: string;
  // If fullPostData is already available (e.g. from FullPostPanel), pass it
  // directly to avoid a redundant fetch.
  prefetchedPost?: FullPostData | null;
};

// ── Social platform config ────────────────────────────────────────────────

type SocialConfig = {
  id: SocialPlatform;
  label: string;
  icon: React.ReactNode;
  color: string;
};

const SOCIAL_PLATFORMS: SocialConfig[] = [
  {
    id: "linkedin",
    label: "LinkedIn",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
      </svg>
    ),
    color:
      "hover:bg-[#0077B5]/10 hover:border-[#0077B5]/40 hover:text-[#0077B5]",
  },
  {
    id: "twitter",
    label: "Twitter",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
    color:
      "hover:bg-[#e7e9ea]/10 hover:border-[#e7e9ea]/40 hover:text-[#e7e9ea]",
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" />
      </svg>
    ),
    color:
      "hover:bg-[#25D366]/10 hover:border-[#25D366]/40 hover:text-[#25D366]",
  },
  {
    id: "reddit",
    label: "Reddit",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z" />
      </svg>
    ),
    color:
      "hover:bg-[#FF4500]/10 hover:border-[#FF4500]/40 hover:text-[#FF4500]",
  },
  {
    id: "telegram",
    label: "Telegram",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
      </svg>
    ),
    color:
      "hover:bg-[#26A5E4]/10 hover:border-[#26A5E4]/40 hover:text-[#26A5E4]",
  },
  {
    id: "facebook",
    label: "Facebook",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    ),
    color:
      "hover:bg-[#1877F2]/10 hover:border-[#1877F2]/40 hover:text-[#1877F2]",
  },
];

// ── Smart share options config ────────────────────────────────────────────

const SMART_OPTIONS: SmartShareOption[] = [
  {
    id: "medium",
    label: "Write on Medium",
    description: "Clean blog format, opens Medium editor",
    canAutoOpen: true,
    autoOpenUrl: "https://medium.com/new-story",
    autoOpenLabel: "Medium Editor",
  },
  {
    id: "blog",
    label: "Copy as Blog Post",
    description: "Full fidelity with emojis and tables",
    canAutoOpen: false,
  },
  {
    id: "notion",
    label: "Copy as Notes (Notion)",
    description: "Clean structured format for notes",
    canAutoOpen: false,
  },
  {
    id: "discussion",
    label: "Copy as Discussion",
    description: "Short, engaging format for forum posts",
    canAutoOpen: false,
  },
];

// ── Format generators map ─────────────────────────────────────────────────

const FORMAT_GENERATORS: Record<
  SmartSharePlatform,
  (data: ReturnType<typeof parsePostData>) => string
> = {
  medium: generateMediumFormat,
  blog: generateBlogFormat,
  notion: generateNotionFormat,
  discussion: generateDiscussionFormat,
};

// ── Component ─────────────────────────────────────────────────────────────

const ShareDialog: React.FC<ShareDialogProps> = ({
  isOpen,
  onClose,
  postId,
  prefetchedPost = null,
}) => {
  const searchParams = useSearchParams();
  const problemTitle = searchParams.get("title") ?? "";

  // Local fetch state — intentionally NOT using postStore.fullPostData
  // to avoid colliding with FullPostPanel's store slot.
  const [postData, setPostData] = useState<FullPostData | null>(prefetchedPost);
  const [isFetching, setIsFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [linkCopied, setLinkCopied] = useState(false);

  // Preview modal state
  const [previewPlatform, setPreviewPlatform] =
    useState<SmartSharePlatform | null>(null);
  const [previewContent, setPreviewContent] = useState("");
  const [previewWarnings, setPreviewWarnings] = useState<
    ReturnType<typeof generateWarnings>
  >([]);

  const shareUrl = buildPostShareUrl(problemTitle, postId);

  // ── Fetch post on open ─────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen || postData) return;

    const fetch = async () => {
      setIsFetching(true);
      setFetchError(null);
      try {
        const res = await axios.get(`${API_URL}/post/getPostDataById`, {
          params: { id: postId },
        });
        setPostData(res.data.data);
      } catch (err: any) {
        setFetchError(
          err?.response?.data?.message ?? "Failed to load post data",
        );
      } finally {
        setIsFetching(false);
      }
    };

    fetch();
  }, [isOpen, postId, postData]);

  // Reset when closed
  useEffect(() => {
    if (!isOpen) {
      setLinkCopied(false);
      setPreviewPlatform(null);
      if (!prefetchedPost) setPostData(null);
    }
  }, [isOpen, prefetchedPost]);
  // ── Handlers ───────────────────────────────────────────────────────────

  const handleCopyLink = async () => {
    await copyToClipboard(shareUrl);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2500);
  };

  const handleSocialShare = (platform: SocialPlatform) => {
    const url = buildPostSocialUrl(platform, shareUrl, postData?.title ?? "");
    openSharePopup(url);
  };

  const handleSmartShare = (platform: SmartSharePlatform) => {
    if (!postData) return;

    const parsed = parsePostData(postData.content, postData.title);
    const content = FORMAT_GENERATORS[platform](parsed);
    const warnings = generateWarnings(parsed, postData.content, platform);

    setPreviewContent(content);
    setPreviewWarnings(warnings);
    setPreviewPlatform(platform);
  };

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <>
      <Dialog open={isOpen && !previewPlatform} onOpenChange={onClose}>
        <DialogContent className={SHARE_DIALOG_CONTENT_CLASS}>
          <DialogHeader className={SHARE_DIALOG_HEADER_CLASS}>
            <div className="flex items-center gap-2">
              <Share2 size={16} className="text-muted-foreground" />
              <DialogTitle className="text-base font-semibold">
                Share Post
              </DialogTitle>
            </div>
          </DialogHeader>

          <div className="px-5 py-4 space-y-5 max-h-[90vh] overflow-y-auto">
            {/* ── Loading / error state ─────────────────────────────── */}
            {isFetching && (
              <div className="flex items-center justify-center px-10 py-10 gap-2 text-muted-foreground text-sm">
                <Loader2 size={16} className="animate-spin text-violet-500" />
                Loading post…
              </div>
            )}

            {fetchError && (
              <p className="text-red-500 text-sm text-center py-4">
                {fetchError}
              </p>
            )}

            {!isFetching && !fetchError && (
              <>
                {/* ── Section: Link ─────────────────────────────────── */}
                <div className="space-y-2">
                  <p
                    className={`text-xs font-medium uppercase tracking-wider flex items-center gap-1.5 ${SHARE_LABEL_CLASS.link}`}
                  >
                    <Link2 size={12} />
                    Link
                  </p>
                  <div className="flex items-center gap-2">
                    <div
                      className={`flex-1 rounded-md px-3 py-2 text-xs text-muted-foreground truncate font-mono ${SHARE_LINK_BOX_CLASS}`}
                    >
                      {shareUrl}
                    </div>
                    <Button
                      size="sm"
                      variant={linkCopied ? "outline" : "secondary"}
                      onClick={handleCopyLink}
                      className={`shrink-0 gap-1.5 text-xs ${linkCopied ? SHARE_COPY_BUTTON_CLASS : SHARE_COPY_BUTTON_CLASS}`}
                    >
                      {linkCopied ? (
                        <>
                          <Check size={12} color="green" />
                          <span className="text-green-600">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy size={12} />
                          Copy
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                <div className={SHARE_DIVIDER_CLASS} />

                {/* ── Section: Primary Share ────────────────────────── */}
                <div className="space-y-2">
                  <p
                    className={`text-xs font-medium uppercase tracking-wider ${SHARE_LABEL_CLASS.primary}`}
                  >
                    🚀 Primary Share
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {SOCIAL_PLATFORMS.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => handleSocialShare(p.id)}
                        className={`flex flex-col items-center gap-1.5 px-2 py-3 rounded-lg border text-muted-foreground text-xs font-medium transition-all duration-150 ${SOCIAL_IDLE_CLASS[p.id]} ${p.color}`}
                      >
                        {p.icon}
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={SHARE_DIVIDER_CLASS} />

                {/* ── Section: Smart Sharing ────────────────────────── */}
                <div className="space-y-2">
                  <p
                    className={`text-xs font-medium uppercase tracking-wider ${SHARE_LABEL_CLASS.content}`}
                  >
                    🧠 Create Content
                  </p>
                  <div className="space-y-1.5">
                    {SMART_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => handleSmartShare(opt.id)}
                        disabled={isFetching || !postData}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border transition-colors text-left disabled:opacity-50 disabled:cursor-not-allowed group ${SMART_OPTION_CLASS[opt.id].button}`}
                      >
                        <div>
                          <p className="text-sm font-medium">{opt.label}</p>
                          <p className="text-xs text-muted-foreground">
                            {opt.description}
                          </p>
                        </div>
                        <ExternalLink
                          size={13}
                          className={`transition-colors shrink-0 ml-2 ${SMART_OPTION_CLASS[opt.id].icon}`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Preview modal — mounted separately so it can animate over the main dialog */}
      {previewPlatform && (
        <SharePreviewModal
          isOpen={!!previewPlatform}
          onClose={() => setPreviewPlatform(null)}
          platform={previewPlatform}
          content={previewContent}
          warnings={previewWarnings}
          showAutoOpenOption={previewPlatform === "medium"}
        />
      )}
    </>
  );
};

export default ShareDialog;
