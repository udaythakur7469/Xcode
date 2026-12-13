import { useUrlDialogStore } from "@/features/urlDialogStore";
import { UrlDialogChange, UrlDialogData, UrlDialogId } from "./urlDialogTypes";
import {
  cleanUrlDialogData,
  getUrlDialogDependents,
  URL_DIALOG_CONFIG,
} from "./urlDialogConfig";
import { buildUrlDialogUrl } from "./urlDialogUrl";
import { recordUrlDialogUrlWrite } from "./urlDialogUrlWrites";
import { clearUrlDialogEntry, startUrlDialogEntry } from "./urlDialogSession";
import type { ReplaceUrlDialogUrl } from "./urlDialogHistory";

export type OpenUrlDialogOptions = {
  // Extra strings the dialog needs back after a reload. Only the fields the
  // dialog is allowed to keep (see urlDialogConfig.ts) are saved.
  data?: UrlDialogData;
};

// Sets or removes the given dialogs' params on the CURRENT address, keeping
// every other param, in ONE URL update. Reads window.location at call time
// instead of useSearchParams so components calling openAiChat() don't each
// need a Suspense boundary just to open a dialog.
const writeUrlDialogUrl = (
  changes: UrlDialogChange[],
  replaceUrl: ReplaceUrlDialogUrl,
) => {
  const { pathname, search, hash } = window.location;
  const params = new URLSearchParams(search);

  const pendingChanges = changes.filter(
    ({ dialog, value }) =>
      params.get(URL_DIALOG_CONFIG[dialog].param) !== value,
  );
  if (pendingChanges.length === 0) return;

  for (const { dialog, value } of pendingChanges) {
    recordUrlDialogUrlWrite(dialog, value);
  }
  replaceUrl(buildUrlDialogUrl(pathname, search, pendingChanges, hash));
};

export const openUrlDialog = (
  dialog: UrlDialogId,
  value: string,
  options: OpenUrlDialogOptions,
  replaceUrl: ReplaceUrlDialogUrl,
) => {
  if (!URL_DIALOG_CONFIG[dialog].isValidValue(value)) return;

  const data = cleanUrlDialogData(dialog, options.data);

  startUrlDialogEntry(dialog, value, data);
  useUrlDialogStore.getState().openUrlDialogState(dialog, value, data);
  writeUrlDialogUrl([{ dialog, value }], replaceUrl);
};

// Used for every way a dialog ends - clicking outside, Esc, the close button -
// because they all mean the same thing: forget the dialog and what was typed
// into it. Dialogs that sit on top of it (the share dialog on the chat) end
// with it.
export const closeUrlDialog = (
  dialog: UrlDialogId,
  replaceUrl: ReplaceUrlDialogUrl,
) => {
  const dialogs = [dialog, ...getUrlDialogDependents(dialog)];
  const store = useUrlDialogStore.getState();

  for (const id of dialogs) {
    store.closeUrlDialogState(id);
    clearUrlDialogEntry(id);
  }

  writeUrlDialogUrl(
    dialogs.map((id) => ({ dialog: id, value: null })),
    replaceUrl,
  );
};
