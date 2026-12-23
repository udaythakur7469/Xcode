import { URL_DIALOG_CONFIG } from "./urlDialogConfig";
import {
  ActiveUrlDialogs,
  UrlDialogEntry,
  UrlDialogId,
} from "./urlDialogTypes";

export type UrlDialogRestoreContext = {
  isUserAuthenticated: boolean;
  // The dialogs that are open right now, including any restored earlier in
  // the same pass (so the share dialog sees the chat it depends on).
  active: ActiveUrlDialogs;
};

// Should a dialog that showed up in the URL from outside (a reload, a tab
// restored by the browser, Back/Forward) actually come back? Only when all of
// this holds, otherwise its param is removed and nothing opens:
//   - this tab has a matching sessionStorage entry (a bookmark, an old history
//     entry or a shared link has none),
//   - the user is signed in, if the dialog needs that (the chat share dialog),
//   - the dialog it opens on top of is open (the share dialog needs the chat).
export const shouldRestoreUrlDialog = (
  dialog: UrlDialogId,
  urlValue: string,
  entry: UrlDialogEntry | null,
  context: UrlDialogRestoreContext,
): boolean => {
  const { requiresAuth, dependsOn } = URL_DIALOG_CONFIG[dialog];

  if (entry?.value !== urlValue) return false;
  if (requiresAuth && !context.isUserAuthenticated) return false;
  if (dependsOn && !context.active[dependsOn]) return false;

  return true;
};
