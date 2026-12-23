// The floating dialogs that can be opened (and survive a reload) through the
// URL:
//   ?aiChat=open | ?chatShare=<chatId> | ?sharePost=<postId>
// Same idea as the auth dialogs (?auth=...), except these can be open at the
// same time - the share dialog sits on top of the AI chat - so every dialog
// gets a param of its own instead of all of them sharing one.
//
// The auth dialogs keep their own system (lib/authDialog). Adding another
// dialog here means: add its id below, then its entry in urlDialogConfig.ts.
export const URL_DIALOG_IDS = ["aiChat", "chatShare", "sharePost"] as const;

export type UrlDialogId = (typeof URL_DIALOG_IDS)[number];

export const isUrlDialogId = (value: unknown): value is UrlDialogId =>
  typeof value === "string" &&
  (URL_DIALOG_IDS as readonly string[]).includes(value);

// ?aiChat= has nothing to carry (the chat is either open or it isn't), so it
// uses this fixed value.
export const AI_CHAT_PARAM_VALUE = "open";

// Extra strings a dialog needs after a reload and can't get from its URL
// value alone (the chat share dialog's link and typed email). Which fields a
// dialog may keep is decided in urlDialogConfig.ts.
export type UrlDialogData = Record<string, string>;

export type UrlDialogEntry = {
  value: string;
  data: UrlDialogData;
};

export type ActiveUrlDialogs = Partial<Record<UrlDialogId, UrlDialogEntry>>;

// One change to the URL: set the dialog's param to `value`, or remove it
// when `value` is null.
export type UrlDialogChange = {
  dialog: UrlDialogId;
  value: string | null;
};
