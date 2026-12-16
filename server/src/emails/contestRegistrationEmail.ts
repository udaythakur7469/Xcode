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

interface ContestRegistrationEmailOptions {
  name: string | null;
  contestTitle: string;
  contestType: string;
  startTime: Date;
  durationMins: number;
  problemCount: number;
  rated: boolean;
  live: boolean;
  reminderComing: boolean;
  contestUrl: string;
  unsubscribeUrl: string;
}

export const contestRegistrationEmail = ({
  name,
  contestTitle,
  contestType,
  startTime,
  durationMins,
  problemCount,
  rated,
  live,
  reminderComing,
  contestUrl,
  unsubscribeUrl,
}: ContestRegistrationEmailOptions): string => {
  const greeting = name ? `Hi ${escapeHtml(name)},` : "Hi,";
  const type = contestType.charAt(0) + contestType.slice(1).toLowerCase();
  const title = `<strong style="color:${colors.white};">${escapeHtml(contestTitle)}</strong>`;

  const intro = live
    ? `${greeting}<br>You're registered for ${title}, and it's live right now. Head to the contest page and start solving.`
    : `${greeting}<br>You're registered for ${title}. It starts on <strong style="color:${colors.white};">${escapeHtml(formatIST(startTime))}</strong>.${reminderComing ? " We'll send you a reminder 30 minutes before it begins." : ""}`;

  const body = `
    ${badge(live ? "contest is live" : "registration confirmed")}
    ${live ? heading("The contest is", "live.") : heading("You're", "in.")}
    ${text(intro)}
    ${button(contestUrl, live ? "Open the contest" : "View the contest")}
    ${editor("registration.ts", [
      `${syn.kw("const")} registration = {`,
      `&nbsp;&nbsp;contest: ${syn.str(`"${escapeHtml(contestTitle)}"`)},`,
      `&nbsp;&nbsp;type: ${syn.str(`"${escapeHtml(type)}"`)},`,
      `&nbsp;&nbsp;${live ? "started" : "starts"}: ${syn.str(`"${escapeHtml(formatIST(startTime))}"`)},`,
      `&nbsp;&nbsp;duration: ${syn.str(`"${escapeHtml(formatDuration(durationMins))}"`)},`,
      `&nbsp;&nbsp;problems: ${syn.num(String(problemCount))},`,
      `&nbsp;&nbsp;rated: ${syn.num(String(rated))},`,
      `&nbsp;&nbsp;status: ${syn.str('"registered"')},`,
      `};`,
      syn.com("// times are in IST, the contest page shows your local time"),
    ])}
    ${linkFallback(contestUrl)}`;

  const footerNote = `You received this email because you registered for this contest. <a href="${escapeHtml(unsubscribeUrl)}" style="color:${colors.textSecondary};">Unsubscribe from contest emails</a>.`;

  const preview = live
    ? `${contestTitle} is live and you're registered`
    : `You're registered for ${contestTitle}`;

  return wrapEmail(body, escapeHtml(preview), footerNote);
};
