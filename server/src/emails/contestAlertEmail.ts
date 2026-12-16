import {
  wrapEmail,
  badge,
  heading,
  text,
  editor,
  syn,
  colors,
  font,
} from "./emailStyles.js";
import { escapeHtml } from "../utils/escapeHtml.js";
import { formatIST, formatUTC } from "../utils/contestTimeFormat.js";
import { DigestIssue, issueCard } from "./contestDigestEmail.js";

// ─── contestAlertEmail ───────────────────────────────────────────────────
//
// The immediate operator email for a critical contest issue. It reuses the
// digest's issue card so an alert and the next day's digest entry look the
// same, and adds a small log block with the identifiers needed to find the
// problem in the server logs.

export interface ContestAlertData {
  issue: DigestIssue;
  kind: string;
  contestId: number | null;
  detectedAt: Date;
}

export const contestAlertEmail = ({
  issue,
  kind,
  contestId,
  detectedAt,
}: ContestAlertData): string => {
  const body = `
    ${badge("critical alert")}
    ${heading("Contest needs", "attention.")}
    ${text(`Detected ${escapeHtml(formatIST(detectedAt))}. Nothing has fixed it yet, so you're hearing about it now instead of in tomorrow's digest.`)}

    <div style="margin-bottom:12px;">${issueCard(issue)}</div>

    ${editor("alert.log", [
      `kind: ${syn.str(`"${escapeHtml(kind)}"`)}`,
      `contest: ${contestId === null ? syn.str('"none"') : syn.num(String(contestId))}`,
      `severity: ${syn.str('"CRITICAL"')}`,
      `detected: ${syn.str(`"${escapeHtml(formatUTC(detectedAt))}"`)}`,
    ])}

    <p style="margin:0;font-size:${font.sizeTiny};color:${colors.textMuted};font-family:${font.family};line-height:1.6;">
      The midnight digest will list this issue as well. A live view is always available at /api/contest/health.
    </p>`;

  const footerNote =
    "This is an operator email, sent immediately when a critical contest issue is recorded and nothing has handled it.";

  return wrapEmail(
    body,
    `Critical: ${escapeHtml(issue.title)}`,
    footerNote,
  );
};
