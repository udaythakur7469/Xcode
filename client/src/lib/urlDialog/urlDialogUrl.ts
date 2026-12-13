import { URL_DIALOG_CONFIG } from "./urlDialogConfig";
import { UrlDialogChange, UrlDialogId } from "./urlDialogTypes";

// Turns the raw value of a dialog's param into the value the dialog would
// have written itself. Anything else (a typo, an old link, someone editing
// the URL) is null.
export const parseUrlDialogParam = (
  dialog: UrlDialogId,
  value: string | null,
): string | null =>
  value !== null && URL_DIALOG_CONFIG[dialog].isValidValue(value)
    ? value
    : null;

// Returns the URL (path + query + hash) with each changed dialog's param set
// to its value, or removed when the value is null. Every other param is kept
// as it is - problem pages depend on ?title=, ?tab= and ?post=, ?sharedChat=
// and ?auth= are in use too - so this is the only place that should ever
// write these params.
export const buildUrlDialogUrl = (
  pathname: string,
  search: string,
  changes: UrlDialogChange[],
  hash = "",
): string => {
  const params = new URLSearchParams(search);

  for (const { dialog, value } of changes) {
    const param = URL_DIALOG_CONFIG[dialog].param;

    if (value === null) {
      params.delete(param);
    } else {
      params.set(param, value);
    }
  }

  const query = params.toString();
  return `${pathname}${query ? `?${query}` : ""}${hash}`;
};
