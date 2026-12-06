import { AuthDialogType } from "./authDialogTypes";

// Writing ?auth= to the URL is asynchronous - router.replace takes a moment
// to show up in useSearchParams. The URL-sync hook has to tell "the URL
// changed because WE wrote it" apart from "the URL changed from outside"
// (Back/Forward, a navigation that dropped the param, a reload), otherwise
// the dialog would close itself in the gap between the two. Every write is
// recorded here, and the sync hook consumes the matching entry when that URL
// value arrives. Entries expire so one that never arrives (updates coalesced
// by Next) can't swallow a genuine outside change later.
const PENDING_WRITE_TTL_MS = 2000;

type PendingWrite = { type: AuthDialogType | null; at: number };

let pendingWrites: PendingWrite[] = [];

const prune = (now: number) => {
  pendingWrites = pendingWrites.filter(
    (write) => now - write.at < PENDING_WRITE_TTL_MS,
  );
};

export const recordAuthDialogUrlWrite = (
  type: AuthDialogType | null,
  now: number = Date.now(),
) => {
  prune(now);
  pendingWrites.push({ type, at: now });
};

// True when `type` is a URL value we wrote ourselves. Also drops any older
// entries that were skipped over, since the URL has moved past them.
export const consumeAuthDialogUrlWrite = (
  type: AuthDialogType | null,
  now: number = Date.now(),
): boolean => {
  prune(now);
  const index = pendingWrites.findIndex((write) => write.type === type);
  if (index === -1) return false;

  pendingWrites = pendingWrites.slice(index + 1);
  return true;
};

export const resetAuthDialogUrlWrites = () => {
  pendingWrites = [];
};
