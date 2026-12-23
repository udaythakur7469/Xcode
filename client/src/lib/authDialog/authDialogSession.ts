import { AuthDialogType, isAuthDialogType } from "./authDialogTypes";
import { isSafeInternalPath } from "./authDialogPath";

// One small note per browser TAB, kept in sessionStorage:
//   - which auth dialog is open,
//   - what the user has typed into it (never passwords, see below),
//   - where to send them after they sign in (the interview pages use this).
//
// A dialog only comes back after a reload when the URL has ?auth=<type> AND
// this note exists, so:
//   - reloading the tab keeps it,
//   - closing the tab/window clears it (sessionStorage dies with the tab), so
//     an old URL, a bookmark or a link someone sent can't pop a dialog open.
const STORAGE_KEY = "authDialogSession";

// The only fields that may ever be saved, per dialog. Passwords are not on
// this list and are rejected again below, so they can't end up in browser
// storage by accident - a stored password is readable by any script running
// on the page and can be written to disk by the browser's session restore.
export const AUTH_DRAFT_FIELDS: Record<AuthDialogType, readonly string[]> = {
  login: ["email", "magicLinkEmail"],
  signup: ["name", "email", "magicLinkEmail"],
  "forgot-password": ["email"],
  logout: [],
};

type AuthDraft = Record<string, string>;

export type AuthDialogSession = {
  type: AuthDialogType;
  next: string | null;
  drafts: Partial<Record<AuthDialogType, AuthDraft>>;
};

const PASSWORD_FIELD_PATTERN = /pass(word)?/i;

const isAuthDraftField = (dialog: AuthDialogType, field: string) =>
  !PASSWORD_FIELD_PATTERN.test(field) &&
  AUTH_DRAFT_FIELDS[dialog].includes(field);

// sessionStorage can be missing (SSR) or blocked (private modes, strict
// settings), so every access goes through here and quietly does nothing
// when it isn't available.
const getStorage = (): Storage | null => {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

// Reads the note back and re-validates all of it. Whatever is in storage
// could have been edited by hand or written by an older version, so nothing
// is trusted: an unknown dialog, an unsafe destination or a non-allowed
// field is dropped instead of being used.
export const readAuthDialogSession = (): AuthDialogSession | null => {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed || !isAuthDialogType(parsed.type)) return null;

    const drafts: AuthDialogSession["drafts"] = {};
    const storedDrafts =
      parsed.drafts && typeof parsed.drafts === "object" ? parsed.drafts : {};

    for (const dialog of Object.keys(storedDrafts)) {
      if (!isAuthDialogType(dialog)) continue;

      const cleaned: AuthDraft = {};
      for (const [field, value] of Object.entries(storedDrafts[dialog] ?? {})) {
        if (typeof value === "string" && isAuthDraftField(dialog, field)) {
          cleaned[field] = value;
        }
      }
      drafts[dialog] = cleaned;
    }

    return {
      type: parsed.type,
      next: isSafeInternalPath(parsed.next) ? parsed.next : null,
      drafts,
    };
  } catch {
    return null;
  }
};

const writeAuthDialogSession = (session: AuthDialogSession) => {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage full or blocked - the dialog still works, it just won't
    // survive a reload.
  }
};

export const clearAuthDialogSession = () => {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear if storage isn't reachable.
  }
};

// A dialog opened from a button starts a fresh note, so what was typed into
// an earlier dialog can never leak into this one.
export const startAuthDialogSession = (
  type: AuthDialogType,
  next: string | null = null,
) => {
  writeAuthDialogSession({
    type,
    next: isSafeInternalPath(next) ? next : null,
    drafts: {},
  });
};

// Switching dialogs from inside one (login -> signup, login -> forgot
// password) keeps the typed fields and the post-login destination, and only
// changes which dialog is showing.
export const switchAuthDialogSession = (type: AuthDialogType) => {
  const current = readAuthDialogSession();

  writeAuthDialogSession({
    type,
    next: current?.next ?? null,
    drafts: current?.drafts ?? {},
  });
};

export const readAuthDraft = (dialog: AuthDialogType): AuthDraft =>
  readAuthDialogSession()?.drafts[dialog] ?? {};

export const readAuthDraftField = (
  dialog: AuthDialogType,
  field: string,
): string => readAuthDraft(dialog)[field] ?? "";

// Does nothing unless a dialog was actually opened (there's a note) and the
// field is allowed - so it can't create a note on its own or store a password.
export const saveAuthDraftField = (
  dialog: AuthDialogType,
  field: string,
  value: string,
) => {
  if (!isAuthDraftField(dialog, field)) return;

  const session = readAuthDialogSession();
  if (!session) return;

  writeAuthDialogSession({
    ...session,
    drafts: {
      ...session.drafts,
      [dialog]: { ...(session.drafts[dialog] ?? {}), [field]: value },
    },
  });
};

export const readAuthDialogNext = (): string | null =>
  readAuthDialogSession()?.next ?? null;
