import type { AiModel } from "@/features/chatStore";

export const MODEL_LABELS: Record<AiModel, string> = {
  chatgpt: "ChatGPT",
  claude: "Claude",
  gemini: "Gemini",
};

// One inner array per company. The menu draws a divider between companies.
// A new model needs an AiModel value, a label, an entry here, and server support.
export const MODEL_GROUPS: AiModel[][] = [["chatgpt"], ["claude"], ["gemini"]];
