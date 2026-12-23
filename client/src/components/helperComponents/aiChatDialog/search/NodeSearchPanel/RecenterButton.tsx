import React from "react";
import { LocateFixed } from "lucide-react";

interface RecenterButtonProps {
  onClick: () => void;
}

// Replaces the old +/- zoom buttons (zoom is now mouse-wheel only). Resets
// zoom level AND scroll position to how they were when the tree was opened.
const RecenterButton: React.FC<RecenterButtonProps> = ({ onClick }) => {
  return (
    <button
      onClick={onClick}
      title="Reset zoom & position"
      aria-label="Recenter tree"
      className="absolute right-5 bottom-5 h-[34px] px-3 flex items-center justify-center gap-2 rounded-lg border border-white/10 shadow-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700 hover:text-[var(--brand)] transition-colors z-[5]"
    >
      <LocateFixed size={15} strokeWidth={2.5} />
      <span className="text-xs font-medium">Recenter</span>
    </button>
  );
};

export default RecenterButton;
