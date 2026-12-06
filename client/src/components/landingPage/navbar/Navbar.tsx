"use client";

import React, { useEffect, useState } from "react";
import { MenubarMenu, MenubarTrigger } from "@/components/ui/menubar";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useUserStore } from "@/features/userStore";
import { useAuthDialog } from "@/hooks/useAuthDialog";
import { ThemeToggle } from "@/components/themes/themeToggle";
import { ResetPasswordDialog } from "@/components/auth/resetPasswordPage/ResetPasswordDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import AccountDropDown from "../helperComponents/AccountDropDown";
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@/components/ui/logout-dropdown-menu";
import { UserProfileSkeleton } from "@/components/accountPage/UserProfileSkeleton";
import NavbarShell from "./NavbarShell";

type NavbarProps = {
  buttons: string[];
  fixed?: boolean;
  variant?: "default" | "brand";
};

const Navbar: React.FC<NavbarProps> = ({
  buttons,
  fixed = false,
  variant = "default",
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // The login / signup / forgot-password / logout dialogs are rendered once
  // for the whole app by AuthDialogHost - this just asks it to open them.
  // Only the reset-password dialog is still owned here, since it opens from
  // the emailed ?resetToken= link.
  const { openLogin, openLogout } = useAuthDialog();
  const [isResetPasswordOpen, setIsResetPasswordOpen] = useState(false);

  // The token read from ?resetToken= — kept in state so the dialog
  // can use it even after we clear it from the URL
  const [resetToken, setResetToken] = useState<string>("");

  const { userData, isUserAuthenticated, isCheckingUserAuth, isHydrated } =
    useUserStore();

  // No mount-effect checkAuth() call here anymore - AuthProvider (mounted
  // once in the root layout) owns the app-wide identity check. isAuthChecked
  // below is derived from the store's own isHydrated/isCheckingUserAuth
  // instead of this component driving its own check.
  const isAuthChecked = isHydrated && !isCheckingUserAuth;

  // ── Auto-open ResetPasswordDialog when ?resetToken= is in the URL ───────────
  // This is how the "Reset my password" email link lands back on the homepage:
  //   Email link → GET /?resetToken=abc123
  //   Navbar detects the param → saves token to state → opens ResetPasswordDialog
  //   After success → router.replace('/') strips the token from the URL
  useEffect(() => {
    const token = searchParams.get("resetToken");
    if (token) {
      setResetToken(token);
      setIsResetPasswordOpen(true);
      // Strip the token from the URL immediately so a page refresh
      // doesn't re-open the dialog with an already-used token
      router.replace("/");
    }
  }, [searchParams, router]);

  // Redirecting unauthenticated users away from /account is owned by
  // AccountAuthGate (it shows the "Login required · Redirecting in 3..."
  // card, then goes back to the previous page). It used to also happen here,
  // which sent them to "/" before that card could be read, and cut
  // LogoutDialog's success countdown short when logging out on /account.

  const goToPage = (Button: string) => {
    switch (Button) {
      case "Explore Xcode":
        return router.push("/explore");
      case "Solve Problems":
        return router.push("/problems");
      case "Mock Interviews":
        return router.push("/interview");
    }
  };

  const name = userData?.name;
  const picture: string | unknown = userData?.picture;
  const firstLetter = name ? name[0] : null;

  const goToHomePage = () => router.push("/");

  const rightSlot = (
    <div className="flex items-center gap-4 px-2">
      <ThemeToggle />
      <MenubarMenu>
        {isUserAuthenticated ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <div className="cursor-pointer">
                <Avatar>
                  <AvatarImage src={picture || ""} />
                  <AvatarFallback>{firstLetter}</AvatarFallback>
                </Avatar>
              </div>
            </DropdownMenuTrigger>
            <AccountDropDown onOpenLogout={() => openLogout()} />
          </DropdownMenu>
        ) : (
          <MenubarTrigger
            className="h-full text-lg"
            onClick={() => openLogin()}
          >
            Login
          </MenubarTrigger>
        )}
      </MenubarMenu>
    </div>
  );

  const isAccountPage = pathname?.includes("/account");
  if (!isAuthChecked && isAccountPage) {
    return (
      <>
        <NavbarShell
          buttons={buttons}
          goToHomePage={goToHomePage}
          goToPage={goToPage}
          rightSlot={<div className="w-8 h-8" />}
          fixed={fixed}
          variant={variant}
        />
        <UserProfileSkeleton />
      </>
    );
  }

  return (
    <>
      <NavbarShell
        buttons={buttons}
        goToHomePage={goToHomePage}
        goToPage={goToPage}
        rightSlot={rightSlot}
        fixed={fixed}
        variant={variant}
      />

      {/* Reset password dialog — auto-opened by ?resetToken= in URL */}
      <ResetPasswordDialog
        isOpen={isResetPasswordOpen}
        token={resetToken}
        onClose={() => setIsResetPasswordOpen(false)}
        openLogin={() => {
          setIsResetPasswordOpen(false);
          openLogin();
        }}
      />
    </>
  );
};

export default Navbar;
