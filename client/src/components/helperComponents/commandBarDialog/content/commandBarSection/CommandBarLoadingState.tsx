import React from "react";
import { Loader2 } from "lucide-react";

const CommandBarLoadingState: React.FC = () => {
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 py-8 text-muted-foreground"
    >
      <Loader2 size={18} className="animate-spin text-[var(--brand)]" />
      <p className="text-sm">Searching...</p>
    </div>
  );
};

export default CommandBarLoadingState;
