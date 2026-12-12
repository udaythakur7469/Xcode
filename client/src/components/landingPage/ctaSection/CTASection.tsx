"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useUserStore } from "@/features/userStore";
import { useAuthDialog } from "@/hooks/useAuthDialog";
import RevealOnScroll from "../helperComponents/RevealOnScroll";

const CTASection: React.FC = () => {
  const router = useRouter();
  const isUserAuthenticated = useUserStore(
    (state) => state.isUserAuthenticated,
  );
  const userName = useUserStore((state) => state.userData?.name);
  const { openSignup } = useAuthDialog();

  const handleClick = () => {
    if (isUserAuthenticated) {
      const name = encodeURIComponent(userName || "");
      router.push(`/account/${name}`);
      return;
    }
    openSignup();
  };

  return (
    <section className="pb-[90px]">
      <div className="max-w-[1280px] mx-auto px-6">
        <RevealOnScroll
          className="relative overflow-hidden text-center rounded-[20px] py-[70px] px-8 border"
          delay={0}
        >
          <div
            className="absolute inset-0 -z-10"
            style={{
              background:
                "linear-gradient(135deg, var(--brand-muted), transparent)",
            }}
          />
          <div
            className="absolute inset-0 -z-10 rounded-[20px]"
            style={{ boxShadow: "inset 0 0 0 1px var(--brand-glow)" }}
          />
          <h2 className="text-[1.7rem] md:text-[2.5rem] font-extrabold mb-4">
            Ready to level up your interview prep?
          </h2>
          <p className="text-muted-foreground mb-[30px]">
            Join thousands of learners already solving, practicing, and
            improving on XCode.
          </p>
          <Button
            size="lg"
            className="bg-brand text-brand-foreground hover:bg-brand-dim px-8 py-6 text-base"
            onClick={handleClick}
          >
            {isUserAuthenticated ? "Go to account →" : "Create free account →"}
          </Button>
        </RevealOnScroll>
      </div>
    </section>
  );
};

export default CTASection;
