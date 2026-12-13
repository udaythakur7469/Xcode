import { UrlDialogId } from "./urlDialogTypes";

// Writing a dialog's param to the URL isn't seen by useSearchParams straight
// away. The URL-sync hook has to tell "the URL changed because WE wrote it"
// apart from "the URL changed from outside" (Back/Forward, a navigation that
// dropped the param, a reload), otherwise a dialog would close itself in the
// gap between the two. Every write is recorded here, and the sync hook
// consumes the matching entry when that URL value arrives. Entries expire so
// one that never arrives (updates coalesced by Next) can't swallow a genuine
// outside change later.
//
// Same approach as authDialogUrlWrites.ts, with the dialog added to the key
// because several of these dialogs can change in the same URL write.
const PENDING_WRITE_TTL_MS = 2000;

type PendingWrite = {
  dialog: UrlDialogId;
  value: string | null;
  at: number;
};

let pendingWrites: PendingWrite[] = [];

const prune = (now: number) => {
  pendingWrites = pendingWrites.filter(
    (write) => now - write.at < PENDING_WRITE_TTL_MS,
  );
};

export const recordUrlDialogUrlWrite = (
  dialog: UrlDialogId,
  value: string | null,
  now: number = Date.now(),
) => {
  prune(now);
  pendingWrites.push({ dialog, value, at: now });
};

// True when `value` is a URL value we wrote ourselves for this dialog. Also
// drops any older entries of the same dialog that were skipped over, since
// its URL value has moved past them.
export const consumeUrlDialogUrlWrite = (
  dialog: UrlDialogId,
  value: string | null,
  now: number = Date.now(),
): boolean => {
  prune(now);
  const index = pendingWrites.findIndex(
    (write) => write.dialog === dialog && write.value === value,
  );
  if (index === -1) return false;

  pendingWrites = pendingWrites.filter(
    (write, position) => write.dialog !== dialog || position > index,
  );
  return true;
};

export const resetUrlDialogUrlWrites = () => {
  pendingWrites = [];
};
