"use client";

import React, { useEffect, useState } from "react";
import { TimerOff } from "lucide-react";
import { Button } from "@/components/ui/button";

// ─── ContestEndedOverlay ─────────────────────────────────────────────────
// Shown the moment a contest ends while the user is still in the workspace.
// It leaves them three ways forward — the final standings, practice mode
// right here in the workspace, or the contest page — and, if they do
// nothing, takes them to the leaderboard after a short countdown. Choosing
// practice stops the countdown.

const REDIRECT_SECONDS = 10;

type ContestEndedOverlayProps = {
  isSettled: boolean;
  onViewLeaderboard: () => void;
  onPractice: () => void;
  onBackToContest: () => void;
};

export default function ContestEndedOverlay({
  isSettled,
  onViewLeaderboard,
  onPractice,
  onBackToContest,
}: ContestEndedOverlayProps) {
  const [secondsLeft, setSecondsLeft] = useState(REDIRECT_SECONDS);

  useEffect(() => {
    if (secondsLeft <= 0) {
      onViewLeaderboard();
      return;
    }
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft]);

  return (
    <div className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center">
      <div className="bg-card border rounded-xl p-8 max-w-sm text-center">
        <TimerOff className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
        <h2 className="text-lg font-bold">Contest has ended</h2>
        <p className="text-sm text-muted-foreground mt-2">
          Submissions are closed.{" "}
          {isSettled
            ? "Final results are in."
            : "Your final standing and rating update are being calculated and will appear on the leaderboard shortly."}
        </p>

        <div className="flex flex-col gap-2 mt-5">
          <Button onClick={onViewLeaderboard}>View leaderboard</Button>
          <Button variant="secondary" onClick={onPractice}>
            Continue in practice mode
          </Button>
          <Button variant="ghost" onClick={onBackToContest}>
            Back to contest page
          </Button>
        </div>

        <p className="text-xs text-muted-foreground mt-4">
          Opening the leaderboard in {secondsLeft}s…
        </p>
      </div>
    </div>
  );
}
