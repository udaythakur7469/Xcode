import React, { useState } from "react";
import { DialogContent } from "@/components/ui/dialog";
import { AUTH_DIALOG_Z_CLASS } from "@/lib/authDialog/authDialogStyles";
import LogoutDialogBody from "./LogoutDialogBody";

type LogoutDialogProps = {
  onClose: () => void;
};

// The dialog shell. AuthDialogHost renders this once for the whole app, so
// it lives for the whole session - everything that has to start fresh on
// every open (the loader / "Logout successful" state and the countdown
// timers) is in LogoutDialogBody, which only exists while the dialog's
// content is mounted. Same split LoginDialog/LoginForm already use.
const LogoutDialog: React.FC<LogoutDialogProps> = ({ onClose }) => {
  // Mirrors LogoutDialogBody's isLoading || isSuccess - keeps the dialog
  // non-dismissible through the whole logout + success-countdown window.
  const [isBusy, setIsBusy] = useState(false);

  return (
    <DialogContent
      className={`sm:max-w-md ${AUTH_DIALOG_Z_CLASS}`}
      overlayClassName={AUTH_DIALOG_Z_CLASS}
      onInteractOutside={(event) => {
        if (isBusy) event.preventDefault();
      }}
      onEscapeKeyDown={(event) => {
        if (isBusy) event.preventDefault();
      }}
    >
      <LogoutDialogBody onClose={onClose} onBusyChange={setIsBusy} />
    </DialogContent>
  );
};

export default LogoutDialog;
