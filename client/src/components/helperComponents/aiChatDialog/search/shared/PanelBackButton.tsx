import React from "react";
import { ArrowLeft } from "lucide-react";

interface PanelBackButtonProps {
  // Returns to the main chat — closes ONLY the search panel, the AI chat
  // dialog itself stays open underneath.
  onClick: () => void;
}

const PanelBackButton: React.FC<PanelBackButtonProps> = ({ onClick }) => (
  <button
    onClick={onClick}
    className="rounded p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
    title="Back to chat"
    aria-label="Back to chat"
  >
    <ArrowLeft size={16} strokeWidth={2.5} />
  </button>
);

export default PanelBackButton;
