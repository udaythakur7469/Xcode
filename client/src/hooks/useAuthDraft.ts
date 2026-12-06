"use client";

import { useCallback, useEffect, useState } from "react";
import { FieldValues, UseFormReturn } from "react-hook-form";
import { AuthDialogType } from "@/lib/authDialog/authDialogTypes";
import {
  readAuthDraft,
  readAuthDraftField,
  saveAuthDraftField,
} from "@/lib/authDialog/authDialogSession";

// What the user had typed into an auth dialog before a reload, so the form
// can start from it. Only the fields in AUTH_DRAFT_FIELDS ever come back -
// never a password (see authDialogSession.ts) - so password inputs always
// start empty.
export const useAuthDraftDefaults = (dialog: AuthDialogType) => {
  const [draft] = useState(() => readAuthDraft(dialog));
  return draft;
};

// Saves the listed fields of a react-hook-form form as they're typed. Used
// by LoginForm and SignupForm.
export const useAuthDraftFormSync = <T extends FieldValues>(
  form: UseFormReturn<T>,
  dialog: AuthDialogType,
  fields: readonly string[],
) => {
  useEffect(() => {
    const subscription = form.watch((values, { name }) => {
      if (!name || !fields.includes(name)) return;

      const value = (values as Record<string, unknown>)[name];
      saveAuthDraftField(dialog, name, typeof value === "string" ? value : "");
    });

    return () => subscription.unsubscribe();
  }, [form, dialog, fields]);
};

// Same idea for a plain useState input (the forgot-password email, the
// magic-link email). Pass null for `dialog` to get an ordinary input that
// isn't saved anywhere.
export const useAuthDraftState = (
  dialog: AuthDialogType | null,
  field: string,
): [string, (value: string) => void] => {
  const [value, setValue] = useState(() =>
    dialog ? readAuthDraftField(dialog, field) : "",
  );

  const updateValue = useCallback(
    (nextValue: string) => {
      setValue(nextValue);
      if (dialog) saveAuthDraftField(dialog, field, nextValue);
    },
    [dialog, field],
  );

  return [value, updateValue];
};
