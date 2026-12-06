"use client";

import React from "react";
import { LoginDialog } from "@/components/auth/loginPage/LoginDialog";
import { SignupDialog } from "@/components/auth/signupPage/SignupDialog";
import { ForgotPasswordDialog } from "@/components/auth/forgotPasswordPage/ForgotPasswordDialog";
import LogoutDialog from "@/components/landingPage/helperComponents/LogoutDialog";
import { Dialog } from "@/components/ui/dialog";
import { useAuthDialog } from "@/hooks/useAuthDialog";
import { useAuthDialogSuccess } from "@/hooks/useAuthDialogSuccess";
import { useAuthDialogUrlSync } from "@/hooks/useAuthDialogUrlSync";

// The only place the login / signup / forgot-password / logout dialogs are
// rendered. Every page, navbar and section used to render its own copy with
// its own open/closed state; now they just call useAuthDialog() and this
// shows the one that's active.
//
// All four are always mounted (never conditionally rendered) so their close
// animations still play, and so LogoutDialog - which has to outlive
// isUserAuthenticated flipping to false - can never be unmounted by whatever
// page it was opened from.
const AuthDialogHost: React.FC = () => {
  useAuthDialogUrlSync();

  const {
    activeAuthDialog,
    openLogin,
    openSignup,
    openForgotPassword,
    closeAuthDialog,
  } = useAuthDialog();
  const handleAuthSuccess = useAuthDialogSuccess();

  return (
    <>
      <LoginDialog
        isOpen={activeAuthDialog === "login"}
        onClose={closeAuthDialog}
        openSignup={() => openSignup()}
        openForgotPassword={() => openForgotPassword()}
        onSuccessfulAuth={handleAuthSuccess}
      />

      <SignupDialog
        isOpen={activeAuthDialog === "signup"}
        onClose={closeAuthDialog}
        openLogin={() => openLogin()}
        onSuccessfulAuth={handleAuthSuccess}
      />

      <ForgotPasswordDialog
        isOpen={activeAuthDialog === "forgot-password"}
        onClose={closeAuthDialog}
        openLogin={() => openLogin()}
      />

      <Dialog
        open={activeAuthDialog === "logout"}
        onOpenChange={(open) => {
          if (!open) closeAuthDialog();
        }}
      >
        <LogoutDialog onClose={closeAuthDialog} />
      </Dialog>
    </>
  );
};

export default AuthDialogHost;
