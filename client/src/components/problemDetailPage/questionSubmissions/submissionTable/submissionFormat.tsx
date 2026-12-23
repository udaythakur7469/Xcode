import React from "react";
import { relativeDate } from "@/services/dateService";

// Number of rows the backend returns per page (getUserSubmissions and
// getAllSubmissions both use a limit of 20)
export const SUBMISSIONS_PAGE_SIZE = 20;

type StatusTone = "ok" | "bad" | "warn" | "other";

const TONE_CLASSES: Record<StatusTone, string> = {
  ok: "bg-green-500/10 text-green-600 dark:text-green-400",
  bad: "bg-red-500/10 text-red-600 dark:text-red-400",
  warn: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",
  other: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
};

// "wrong_answer" -> "Wrong answer", "time_limit_exceeded" -> "Time limit exceeded"
export const formatStatus = (status: string | undefined | null): string => {
  if (!status) return "N/A";
  const text = status.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const getStatusTone = (status: string): StatusTone => {
  if (status === "accepted") return "ok";
  if (status === "wrong_answer") return "bad";
  if (status === "time_limit_exceeded") return "warn";
  return "other";
};

// Memory is stored in KB. Anything over 1 MB is easier to read in MB.
export const formatMemory = (kilobytes: number): string =>
  kilobytes >= 1024 ? `${(kilobytes / 1024).toFixed(1)} MB` : `${kilobytes} KB`;

export const formatExactDate = (dateString: string): string =>
  new Date(dateString).toLocaleString();

export const formatRelativeDate = (dateString: string): string =>
  relativeDate(dateString);

export const SubmissionStatusPill: React.FC<{ status: string }> = ({
  status,
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ${TONE_CLASSES[getStatusTone(status)]}`}
  >
    <span className="h-1.5 w-1.5 rounded-full bg-current" />
    {formatStatus(status)}
  </span>
);

export const LanguageBadge: React.FC<{ language: string }> = ({ language }) => (
  <span className="inline-block rounded-md bg-secondary px-2 py-0.5 text-[12.5px] text-muted-foreground">
    {language}
  </span>
);

const AVATAR_COLORS = [
  "bg-indigo-500",
  "bg-teal-600",
  "bg-orange-600",
  "bg-purple-500",
  "bg-sky-600",
  "bg-pink-600",
  "bg-lime-700",
];

export const InitialAvatar: React.FC<{ name: string; size?: number }> = ({
  name,
  size = 24,
}) => {
  const color =
    AVATAR_COLORS[
      [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) %
        AVATAR_COLORS.length
    ];
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.44 }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${color}`}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
};
