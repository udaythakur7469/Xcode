import React from "react";
import { LogIn, UserPlus } from "lucide-react";
import { useAuthDialog } from "@/hooks/useAuthDialog";

type SubmissionsAuthGateProps = {
  title: string;
  description: string;
};

// Shown instead of the table while the user is logged out. There is nothing to
// fetch (and no point hitting a 401) until they log in.
const SubmissionsAuthGate: React.FC<SubmissionsAuthGateProps> = ({
  title,
  description,
}) => {
  const { openLogin, openSignup } = useAuthDialog();

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-muted text-brand">
        <LogIn size={20} strokeWidth={2.3} />
      </div>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="max-w-[260px] text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
      <div className="mt-1 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => openLogin()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-[12.5px] font-semibold text-brand-foreground transition-colors hover:bg-brand-dim"
        >
          <LogIn size={13} strokeWidth={2.3} />
          Log In
        </button>
        <button
          type="button"
          onClick={() => openSignup()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 dark:border-white/10 bg-secondary px-3.5 py-1.5 text-[12.5px] font-medium text-foreground transition-colors hover:bg-muted"
        >
          <UserPlus size={13} strokeWidth={2.3} />
          Sign Up
        </button>
      </div>
    </div>
  );
};

export default SubmissionsAuthGate;
