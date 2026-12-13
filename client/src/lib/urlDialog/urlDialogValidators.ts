// Everything that comes back from the URL or from sessionStorage can be
// edited by hand, so each value is checked before it's trusted. These are the
// checks, kept apart from the config so each one can be read (and tested) on
// its own.

// Chat ids, share ids and post ids are all short ids made of letters,
// digits, "-" and "_". Anything else (spaces, slashes, quotes, a very long
// string) is not one of ours.
const DIALOG_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export const isSafeDialogId = (value: unknown): value is string =>
  typeof value === "string" && DIALOG_ID_PATTERN.test(value);

// The chat share dialog shows a link and keeps it in sessionStorage, so a
// reload can show the same link instead of creating a new share on the
// server. It has to be a link to THIS site with a valid ?sharedChat= id,
// otherwise a tampered value could put someone else's link in front of the
// user inside our own dialog.
export const isSafeChatShareUrl = (value: unknown): value is string => {
  if (typeof value !== "string" || typeof window === "undefined") return false;

  try {
    const url = new URL(value);
    const shareId = url.searchParams.get("sharedChat");

    return (
      url.origin === window.location.origin && isSafeDialogId(shareId ?? "")
    );
  } catch {
    return false;
  }
};

// The recipient email typed into the chat share dialog. This is only a
// draft, not a validated address (the dialog and the server validate that),
// so the check is just: a string of a sane length with no control characters.
const MAX_DRAFT_EMAIL_LENGTH = 254;

export const isSafeDraftEmail = (value: unknown): value is string =>
  typeof value === "string" &&
  value.length <= MAX_DRAFT_EMAIL_LENGTH &&
  !/[\u0000-\u001f\u007f]/.test(value);
