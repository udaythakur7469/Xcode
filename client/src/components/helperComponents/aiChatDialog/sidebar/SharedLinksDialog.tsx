"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LoaderCircle } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useChatStore, type SharedLink } from "@/features/chatStore";
import { chatToast } from "../chat/chatToast";
import { Spinner } from "../motionPrimitives";

const message = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";

const linkFor = (id: string) => `${window.location.origin}?sharedChat=${id}`;

export default function SharedLinksDialog({ onClose }: { onClose: () => void }) {
  const getSharedLinks = useChatStore((s) => s.getSharedLinks);
  const revokeSharedLink = useChatStore((s) => s.revokeSharedLink);
  const [links, setLinks] = useState<SharedLink[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    getSharedLinks()
      .then(setLinks)
      .catch((error) => setLoadError(message(error)));
  }, [getSharedLinks]);

  const copy = (id: string) =>
    navigator.clipboard
      .writeText(linkFor(id))
      .then(() => setCopiedId(id))
      .catch(() => chatToast.error("Could not copy the link"));

  const revoke = async (id: string) => {
    try {
      await revokeSharedLink(id);
      setLinks((current) => current?.filter((l) => l.id !== id) ?? null);
      chatToast.success("Link revoked");
    } catch (error) {
      chatToast.error(message(error));
    } finally {
      setConfirmingId(null);
    }
  };

  const button = "rounded-md bg-zinc-700 px-3 py-1.5 text-xs hover:brightness-110";

  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent
        asChild
        className="!animate-none z-[10001] flex max-h-[calc(80dvh-5px)] w-[92vw] max-w-[520px] flex-col gap-2 rounded-2xl border-zinc-700 bg-[#202023] p-5 pb-[15px] text-white"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.97, x: "-50%", y: "-50%" }}
          animate={{ opacity: 1, scale: 1, x: "-50%", y: "-50%" }}
          transition={{ duration: 0.2 }}
        >
          <AlertDialogTitle className="text-base">
            Shared links
          </AlertDialogTitle>
          <AlertDialogDescription className="text-xs text-zinc-400">
            Anyone with a link can read that snapshot.
          </AlertDialogDescription>
          <div className="min-h-0 overflow-y-auto overflow-x-hidden">
            {loadError ? (
              <p className="py-6 text-center text-sm text-red-400">
                {loadError}
              </p>
            ) : links === null ? (
              <div className="flex justify-center py-6">
                <Spinner>
                  <LoaderCircle size={18} />
                </Spinner>
              </div>
            ) : links.length === 0 ? (
              <p className="py-6 text-center text-sm text-zinc-400">
                You have no shared links
              </p>
            ) : (
              <AnimatePresence initial={false}>
                {links.map((link) => (
                  <motion.div
                    key={link.id}
                    exit={{ opacity: 0, x: -30, height: 0 }}
                    className="flex flex-wrap items-center gap-2 overflow-hidden border-b border-zinc-700 py-3"
                  >
                    <div className="min-w-[180px] flex-1">
                      <p className="truncate text-sm font-semibold">
                        {link.title}
                      </p>
                      <p className="truncate text-xs text-zinc-400">
                        {new Date(link.createdAt).toLocaleDateString(
                          undefined,
                          {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          },
                        )}{" "}
                        · {linkFor(link.id)}
                      </p>
                    </div>
                    {confirmingId === link.id ? (
                      <>
                        <button
                          type="button"
                          className={`${button} !bg-red-600`}
                          onClick={() => revoke(link.id)}
                        >
                          Confirm revoke
                        </button>
                        <button
                          type="button"
                          className={button}
                          onClick={() => setConfirmingId(null)}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className={button}
                          onClick={() => copy(link.id)}
                        >
                          {copiedId === link.id ? "Copied" : "Copy"}
                        </button>
                        <button
                          type="button"
                          className={button}
                          onClick={() => setConfirmingId(link.id)}
                        >
                          Revoke
                        </button>
                      </>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>
          <AlertDialogCancel className="self-end border-transparent bg-zinc-700 text-white hover:bg-zinc-600 hover:text-white">
            Close
          </AlertDialogCancel>
        </motion.div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
