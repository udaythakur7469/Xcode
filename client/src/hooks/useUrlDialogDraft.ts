"use client";

import { useCallback, useEffect, useState } from "react";
import { UrlDialogId } from "@/lib/urlDialog/urlDialogTypes";
import {
  readUrlDialogDataField,
  saveUrlDialogDataField,
} from "@/lib/urlDialog/urlDialogSession";

// A plain useState input whose text survives a reload while its dialog is
// open (the recipient email in the chat share dialog). Same idea as
// useAuthDraftState.
//
// The value is (re)loaded every time `isOpen` turns true, not just on the
// first render: the dialog component stays mounted while closed, and after a
// reload it mounts BEFORE the URL sync has brought the dialog back. Each
// opening starts from whatever its own session entry holds - empty for a
// dialog opened from a button, the saved text for one restored by a reload.
export const useUrlDialogDraftState = (
  dialog: UrlDialogId,
  field: string,
  isOpen: boolean,
): [string, (value: string) => void] => {
  const [value, setValue] = useState("");

  useEffect(() => {
    if (isOpen) setValue(readUrlDialogDataField(dialog, field));
  }, [isOpen, dialog, field]);

  const updateValue = useCallback(
    (nextValue: string) => {
      setValue(nextValue);
      saveUrlDialogDataField(dialog, field, nextValue);
    },
    [dialog, field],
  );

  return [value, updateValue];
};
