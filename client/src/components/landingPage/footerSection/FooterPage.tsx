"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useUserStore } from "@/features/userStore";
import { useAuthDialog } from "@/hooks/useAuthDialog";
import Link from "next/link";

type FooterPageProps = {};

const FooterPage: React.FC<FooterPageProps> = () => {
  const router = useRouter();
  const pathname = usePathname();

  const userData = useUserStore((state) => state.userData);
  const isUserAuthenticated = useUserStore(
    (state) => state.isUserAuthenticated,
  );
  const { openLogin, openSignup, openLogout } = useAuthDialog();

  const goToAccountPage = (e: React.MouseEvent) => {
    e.preventDefault();
    const name = encodeURIComponent(userData?.name || "");
    router.push(`/account/${name}`);
  };

  const isExplorePage = pathname?.includes("/explore");

  return (
    <>
      <footer id="footer" className="border-t border-border pt-[60px] pb-8">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-[1.4fr_1fr_1fr_1fr] gap-10 mb-[50px]">
            <div>
              <div className="flex items-center gap-2.5 font-bold text-xl">
                <span
                  className="w-2.5 h-2.5 rounded-full bg-brand"
                  style={{ boxShadow: "0 0 12px var(--brand-glow)" }}
                />
                XCode
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed mt-3.5 max-w-[280px]">
                A modern, judged coding platform to practice, get AI interview
                feedback, and actually retain what you learn.
              </p>
            </div>

            <div>
              <h5 className="font-mono text-xs uppercase tracking-wide text-muted-foreground mb-4">
                Platform
              </h5>
              <ul className="flex flex-col gap-2.5 text-sm">
                <li>
                  <Link
                    href="/problems"
                    className="opacity-80 hover:opacity-100 hover:text-brand transition-colors"
                  >
                    Solve problems
                  </Link>
                </li>
                <li>
                  {isExplorePage ? (
                    <Link
                      href="/"
                      className="opacity-80 hover:opacity-100 hover:text-brand transition-colors"
                    >
                      Visit home
                    </Link>
                  ) : (
                    <Link
                      href="/explore"
                      className="opacity-80 hover:opacity-100 hover:text-brand transition-colors"
                    >
                      Explore Xcode
                    </Link>
                  )}
                </li>
                <li>
                  <Link
                    href="/interview"
                    className="opacity-80 hover:opacity-100 hover:text-brand transition-colors"
                  >
                    Practice Interviews
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h5 className="font-mono text-xs uppercase tracking-wide text-muted-foreground mb-4">
                Interview Prep
              </h5>
              <ul className="flex flex-col gap-2.5 text-sm">
                <li>
                  <Link
                    href="/interview"
                    className="opacity-80 hover:opacity-100 hover:text-brand transition-colors"
                  >
                    Practice Interviews
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h5 className="font-mono text-xs uppercase tracking-wide text-muted-foreground mb-4">
                Account
              </h5>
              <ul className="flex flex-col gap-2.5 text-sm">
                {isUserAuthenticated ? (
                  <>
                    <li>
                      <button
                        type="button"
                        onClick={goToAccountPage}
                        className="opacity-80 hover:opacity-100 hover:text-brand transition-colors"
                      >
                        My Account
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => openLogout()}
                        className="opacity-80 hover:opacity-100 hover:text-brand transition-colors"
                      >
                        Log out
                      </button>
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      <button
                        type="button"
                        onClick={() => openSignup()}
                        className="opacity-80 hover:opacity-100 hover:text-brand transition-colors"
                      >
                        Sign up
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => openLogin()}
                        className="opacity-80 hover:opacity-100 hover:text-brand transition-colors"
                      >
                        Log in
                      </button>
                    </li>
                  </>
                )}
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap justify-between items-center gap-3.5 pt-[26px] border-t border-border text-sm text-muted-foreground">
            <span>
              © {new Date().getFullYear()} XCode. Built by Uday Thakur.
            </span>
          </div>
        </div>
      </footer>
    </>
  );
};

export default FooterPage;
