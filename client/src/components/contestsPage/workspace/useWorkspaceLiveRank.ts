"use client";

import { useEffect, useState } from "react";
import { useSocket } from "@/context/socketContext";

// ─── useWorkspaceLiveRank ────────────────────────────────────────────────
// Joins the contest's socket room for the lifetime of the workspace and
// keeps the participant's own rank/solved/penalty in sync. The server sends
// each participant only THEIR row, privately ("contest:rank:update" — see
// contestRealtimeService.ts), so the payload stays tiny no matter how many
// people are competing. Two lifecycle events ride along: "contest:ended"
// the instant the contest ends, and "contest:settled" once ratings are
// final. Deliberately a thin hook, not a store — this state is only ever
// relevant to the one workspace instance currently mounted.

export interface LiveRankState {
  rank: number | null;
  solvedCount: number;
  penaltyMins: number;
}

type RankUpdatePayload = {
  contestId: number;
  rank: number;
  solvedCount: number;
  penaltyMins: number;
  totalPoints: number;
};

export function useWorkspaceLiveRank(
  contestId: number | undefined,
  initial: LiveRankState,
  onContestEnded: () => void,
  onContestSettled: () => void,
) {
  const { socket } = useSocket();
  const [liveRank, setLiveRank] = useState<LiveRankState>(initial);

  useEffect(() => {
    setLiveRank(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contestId]);

  useEffect(() => {
    if (!socket || !contestId) return;

    socket.emit("contest:join", contestId);

    const handleRankUpdate = (payload: RankUpdatePayload) => {
      if (payload.contestId !== contestId) return;
      setLiveRank({
        rank: payload.rank,
        solvedCount: payload.solvedCount,
        penaltyMins: payload.penaltyMins,
      });
    };

    const handleEnded = (payload: { contestId: number }) => {
      if (payload.contestId === contestId) onContestEnded();
    };

    const handleSettled = (payload: { contestId: number }) => {
      if (payload.contestId === contestId) onContestSettled();
    };

    socket.on("contest:rank:update", handleRankUpdate);
    socket.on("contest:ended", handleEnded);
    socket.on("contest:settled", handleSettled);

    return () => {
      socket.emit("contest:leave", contestId);
      socket.off("contest:rank:update", handleRankUpdate);
      socket.off("contest:ended", handleEnded);
      socket.off("contest:settled", handleSettled);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, contestId]);

  return liveRank;
}
