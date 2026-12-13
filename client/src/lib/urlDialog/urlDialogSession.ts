import {
  cleanUrlDialogData,
  isValidUrlDialogDataValue,
  URL_DIALOG_CONFIG,
} from "./urlDialogConfig";
import {
  UrlDialogData,
  UrlDialogEntry,
  UrlDialogId,
  URL_DIALOG_IDS,
} from "./urlDialogTypes";

// One small note per browser TAB, kept in sessionStorage, for the dialogs in
// urlDialogTypes.ts:
//   - which of them are open, and the value in their URL param,
//   - the few extra strings they need back after a reload (the chat share
//     link, the typed recipient email).
//
// A dialog only comes back after a reload when its param is in the URL AND
// this note has a matching entry, so:
//   - reloading the tab keeps it,
//   - closing the tab/window clears it (sessionStorage dies with the tab), so
//     an old URL, a bookmark or a link someone sent can't pop a dialog open.
//
// Same idea as authDialogSession.ts. It's a separate note (own key) so the two
// systems never overwrite each other.
const STORAGE_KEY = "urlDialogSession";

type UrlDialogSession = Partial<Record<UrlDialogId, UrlDialogEntry>>;

// sessionStorage can be missing (SSR) or blocked (private modes, strict
// settings), so every access goes through here and quietly does nothing when
// it isn't available.
const getStorage = (): Storage | null => {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

// Reads the note back and re-validates all of it. Whatever is in storage
// could have been edited by hand or written by an older version, so nothing
// is trusted: an unknown dialog, an invalid value or a non-allowed field is
// dropped instead of being used.
const readSession = (): UrlDialogSession => {
  const storage = getStorage();
  if (!storage) return {};

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return {};

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};

    const session: UrlDialogSession = {};

    for (const dialog of URL_DIALOG_IDS) {
      const stored = parsed[dialog];
      if (!stored || typeof stored.value !== "string") continue;
      if (!URL_DIALOG_CONFIG[dialog].isValidValue(stored.value)) continue;

      session[dialog] = {
        value: stored.value,
        data: cleanUrlDialogData(dialog, stored.data ?? {}),
      };
    }

    return session;
  } catch {
    return {};
  }
};

const writeSession = (session: UrlDialogSession) => {
  const storage = getStorage();
  if (!storage) return;

  try {
    if (Object.keys(session).length === 0) {
      storage.removeItem(STORAGE_KEY);
    } else {
      storage.setItem(STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Storage full or blocked - the dialog still works, it just won't
    // survive a reload.
  }
};

export const readUrlDialogEntry = (
  dialog: UrlDialogId,
): UrlDialogEntry | null => readSession()[dialog] ?? null;

// A dialog opened from a button starts a fresh entry, so what was typed into
// an earlier opening can never leak into this one.
export const startUrlDialogEntry = (
  dialog: UrlDialogId,
  value: string,
  data: UrlDialogData = {},
) => {
  if (!URL_DIALOG_CONFIG[dialog].isValidValue(value)) return;

  writeSession({
    ...readSession(),
    [dialog]: { value, data: cleanUrlDialogData(dialog, data) },
  });
};

export const clearUrlDialogEntry = (dialog: UrlDialogId) => {
  const { [dialog]: removed, ...rest } = readSession();
  if (!removed) return;

  writeSession(rest);
};

export const readUrlDialogDataField = (
  dialog: UrlDialogId,
  field: string,
): string => readUrlDialogEntry(dialog)?.data[field] ?? "";

// Does nothing unless the dialog was actually opened (there's an entry) and
// the field is allowed with a valid value - so it can't create an entry on its
// own or store something the dialog isn't meant to keep.
export const saveUrlDialogDataField = (
  dialog: UrlDialogId,
  field: string,
  value: string,
) => {
  if (!isValidUrlDialogDataValue(dialog, field, value)) return;

  const session = readSession();
  const entry = session[dialog];
  if (!entry) return;

  writeSession({
    ...session,
    [dialog]: { ...entry, data: { ...entry.data, [field]: value } },
  });
};
