"use client";

import { useRef } from "react";

// Remembers the last value that wasn't null. A dialog that is always mounted
// but driven by a value from the URL store (the chat share link, the post id)
// loses that value the moment it closes - while its close animation is still
// playing. Passing it through here keeps the content on screen until the
// dialog is fully gone.
export const useRetainedValue = <T>(value: T | null): T | null => {
  const retained = useRef<T | null>(value);

  if (value !== null) retained.current = value;

  return retained.current;
};
