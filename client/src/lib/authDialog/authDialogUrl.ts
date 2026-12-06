import {
  AUTH_DIALOG_PARAM,
  AuthDialogType,
  isAuthDialogType,
} from "./authDialogTypes";

// Turns the raw ?auth= value into a dialog type. Anything that isn't one of
// the known dialogs (a typo, an old link, someone editing the URL) is null.
export const parseAuthDialogParam = (
  value: string | null,
): AuthDialogType | null => (isAuthDialogType(value) ? value : null);

// Returns the URL (path + query + hash) with ?auth= set to `type`, or removed
// when `type` is null. Every other param is kept as it is - problem pages
// depend on ?title=, and ?tab=, ?post= and ?sharedChat= are in use too - so
// this is the only place that should ever write the auth param.
export const buildAuthDialogUrl = (
  pathname: string,
  search: string,
  type: AuthDialogType | null,
  hash = "",
): string => {
  const params = new URLSearchParams(search);

  if (type) {
    params.set(AUTH_DIALOG_PARAM, type);
  } else {
    params.delete(AUTH_DIALOG_PARAM);
  }

  const query = params.toString();
  return `${pathname}${query ? `?${query}` : ""}${hash}`;
};
