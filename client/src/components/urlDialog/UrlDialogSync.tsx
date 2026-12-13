"use client";

import { useUrlDialogUrlSync } from "@/hooks/useUrlDialogUrlSync";

// Renders nothing - it only runs the hook that brings the AI chat, chat share
// and share post dialogs back after a reload (see useUrlDialogUrlSync).
// Mounted once, through UrlDialogProvider in the root layout.
const UrlDialogSync: React.FC = () => {
  useUrlDialogUrlSync();

  return null;
};

export default UrlDialogSync;
