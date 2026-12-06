// FloatingDialog (the AI chat and the command bar) sits at z-[9999], above
// the z-50 every Radix dialog uses - so an auth dialog opened while the chat
// is up would end up hidden behind it. Applied to both the overlay and the
// content of every auth dialog (see CustomDialog and LogoutDialog) so they
// always render above the chat. Only the auth dialogs are raised, not every
// dialog in the app.
export const AUTH_DIALOG_Z_CLASS = "z-[10000]";
