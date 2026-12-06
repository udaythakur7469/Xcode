// The auth dialogs that can be opened (and survive a reload) through the URL:
//   ?auth=login | signup | forgot-password | logout
// ResetPasswordDialog is deliberately NOT in this list - it opens from the
// emailed ?resetToken= link and Navbar strips that token from the URL right
// away on purpose, so a reload can't reuse it.
export const AUTH_DIALOG_TYPES = [
  "login",
  "signup",
  "forgot-password",
  "logout",
] as const;

export type AuthDialogType = (typeof AUTH_DIALOG_TYPES)[number];

export const AUTH_DIALOG_PARAM = "auth";

export const isAuthDialogType = (value: unknown): value is AuthDialogType =>
  typeof value === "string" &&
  (AUTH_DIALOG_TYPES as readonly string[]).includes(value);
