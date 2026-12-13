import {
  AI_CHAT_PARAM_VALUE,
  UrlDialogData,
  UrlDialogId,
  URL_DIALOG_IDS,
} from "./urlDialogTypes";
import {
  isSafeChatShareUrl,
  isSafeDialogId,
  isSafeDraftEmail,
} from "./urlDialogValidators";

type UrlDialogConfig = {
  // The query param the dialog lives in.
  param: string;
  // Is this a value the dialog could have written itself? Anything else in
  // the param (a typo, an old link) is treated as "no dialog".
  isValidValue: (value: string) => boolean;
  // The only extra fields the dialog may keep in sessionStorage, each with
  // the check its value has to pass. A field that isn't listed here is never
  // saved or read back.
  data: Record<string, (value: string) => boolean>;
  // The dialog only makes sense on top of another one (the share dialog
  // opens from inside the chat). It can't come back without it, and closes
  // when it closes.
  dependsOn: UrlDialogId | null;
  // Needs a signed-in user to be shown at all.
  requiresAuth: boolean;
};

export const URL_DIALOG_CONFIG: Record<UrlDialogId, UrlDialogConfig> = {
  aiChat: {
    param: "aiChat",
    isValidValue: (value) => value === AI_CHAT_PARAM_VALUE,
    data: {},
    dependsOn: null,
    requiresAuth: false,
  },
  chatShare: {
    param: "chatShare",
    isValidValue: isSafeDialogId,
    data: {
      shareUrl: isSafeChatShareUrl,
      recipientEmail: isSafeDraftEmail,
    },
    dependsOn: "aiChat",
    requiresAuth: true,
  },
  sharePost: {
    param: "sharePost",
    isValidValue: isSafeDialogId,
    data: {},
    dependsOn: null,
    requiresAuth: false,
  },
};

// Every dialog that has to close when `dialog` closes, directly or through
// another dialog.
export const getUrlDialogDependents = (dialog: UrlDialogId): UrlDialogId[] => {
  const direct = URL_DIALOG_IDS.filter(
    (id) => URL_DIALOG_CONFIG[id].dependsOn === dialog,
  );

  return direct.flatMap((id) => [id, ...getUrlDialogDependents(id)]);
};

export const isUrlDialogDataField = (dialog: UrlDialogId, field: string) =>
  Object.prototype.hasOwnProperty.call(URL_DIALOG_CONFIG[dialog].data, field);

export const isValidUrlDialogDataValue = (
  dialog: UrlDialogId,
  field: string,
  value: unknown,
): value is string =>
  typeof value === "string" &&
  isUrlDialogDataField(dialog, field) &&
  URL_DIALOG_CONFIG[dialog].data[field](value);

// Keeps only the fields the dialog is allowed to save, with valid values.
export const cleanUrlDialogData = (
  dialog: UrlDialogId,
  data: Record<string, unknown> = {},
): UrlDialogData => {
  const cleaned: UrlDialogData = {};

  for (const [field, value] of Object.entries(data)) {
    if (isValidUrlDialogDataValue(dialog, field, value)) {
      cleaned[field] = value;
    }
  }

  return cleaned;
};
