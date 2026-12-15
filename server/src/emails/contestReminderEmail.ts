import {
  wrapEmail,
  badge,
  heading,
  text,
  button,
  editor,
  linkFallback,
  syn,
  colors,
} from "./emailStyles.js";
import { escapeHtml } from "../utils/escapeHtml.js";
import { formatDuration, formatIST } from "../utils/contestTimeFormat.js";

interface ContestReminderEmailOptions {
  name: string | null;
  contestTitle: string;
  contestType: string;
  startTime: Date;
  durationMins: number;
  problemCount: number;
  rated: boolean;
  contestUrl: string;
  unsubscribeUrl: string;
}

export const contestReminderEmail = ({
  name,
  contestTitle,
  contestType,
  startTime,
  durationMins,
  problemCount,
  rated,
  contestUrl,
  unsubscribeUrl,
}: ContestReminderEmailOptions): string => {
  const greeting = name ? `Hi ${escapeHtml(name)},` : "Hi,";
  const type = contestType.charAt(0) + contestType.slice(1).toLowerCase();

  const body = `
    ${badge("starts in 30 minutes")}
    ${heading("Get ready to", "compete.")}
    ${text(`${greeting}<br>You're registered for <strong style="color:${colors.white};">${escapeHtml(contestTitle)}</strong>. Get your editor ready and head to the contest page a few minutes early.`)}
    ${button(contestUrl, "Open the contest")}
    ${editor("contest.ts", [
      `${syn.kw("const")} contest = {`,
      `&nbsp;&nbsp;title: ${syn.str(`"${escapeHtml(contestTitle)}"`)},`,
      `&nbsp;&nbsp;type: ${syn.str(`"${escapeHtml(type)}"`)},`,
      `&nbsp;&nbsp;starts: ${syn.str(`"${escapeHtml(formatIST(startTime))}"`)},`,
      `&nbsp;&nbsp;duration: ${syn.str(`"${escapeHtml(formatDuration(durationMins))}"`)},`,
      `&nbsp;&nbsp;problems: ${syn.num(String(problemCount))},`,
      `&nbsp;&nbsp;rated: ${syn.num(String(rated))},`,
      `};`,
      syn.com("// times are in IST, the contest page shows your local time"),
    ])}
    ${linkFallback(contestUrl)}`;

  const footerNote = `You received this email because you registered for this contest. <a href="${escapeHtml(unsubscribeUrl)}" style="color:${colors.textSecondary};">Unsubscribe from contest emails</a>.`;

  return wrapEmail(
    body,
    `${escapeHtml(contestTitle)} starts in 30 minutes`,
    footerNote,
  );
};
