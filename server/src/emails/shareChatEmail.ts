import {
  wrapEmail,
  badge,
  heading,
  text,
  button,
  editor,
  linkFallback,
  escapeHtml,
  syn,
} from "./emailStyles.js";

interface SharedChatEmailOptions {
  shareUrl: string;
  chatTitle?: string | null;
}

export const sharedChatEmail = ({
  shareUrl,
  chatTitle,
}: SharedChatEmailOptions): string => {
  const title = escapeHtml(chatTitle?.trim() || "Shared conversation");

  const body = `
    ${badge("shared from Nova AI")}
    ${heading("A chat worth", "reading.")}
    ${text("Someone sent you a Nova AI conversation. Open it to read the whole thread.")}
    ${editor("shared_chat.md", [
      syn.fn(`# ${title}`),
      syn.com("&gt; read-only snapshot"),
      `&gt; ${syn.str("fork it")} to continue in your own account`,
    ])}
    ${button(shareUrl, "View chat")}
    ${linkFallback(shareUrl)}`;

  return wrapEmail(
    body,
    "Someone shared a Nova AI chat with you",
    "You received this email because someone shared a Nova AI chat with this address. If you weren't expecting it, you can ignore it.",
  );
};
