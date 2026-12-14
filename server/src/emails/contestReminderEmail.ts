import { wrapEmail, colors, font } from "./emailStyles.js";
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

const detailRow = (label: string, value: string): string => `
  <tr>
    <td style="padding: 8px 0; font-size: ${font.sizeSmall}; color: ${colors.textMuted}; font-family: ${font.family}; width: 38%;">${label}</td>
    <td style="padding: 8px 0; font-size: ${font.sizeBase}; color: ${colors.textPrimary}; font-weight: 600; font-family: ${font.family};">${value}</td>
  </tr>`;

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

  const body = `
    <!-- Badge -->
    <table cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 20px;">
      <tr>
        <td style="
          background-color: ${colors.accent};
          border-radius: 20px;
          padding: 4px 12px;
          font-size: ${font.sizeTiny};
          font-weight: 700;
          letter-spacing: 0.08em;
          color: ${colors.white};
          font-family: ${font.family};
        ">STARTS IN 30 MINUTES</td>
      </tr>
    </table>

    <!-- Heading -->
    <h1 style="
      margin: 0 0 8px;
      font-size: 22px;
      font-weight: 600;
      color: ${colors.textPrimary};
      font-family: ${font.family};
      letter-spacing: -0.3px;
    ">${escapeHtml(contestTitle)}</h1>

    <p style="
      margin: 0 0 24px;
      font-size: ${font.sizeBase};
      color: ${colors.textSecondary};
      font-family: ${font.family};
      line-height: ${font.lineHeight};
    ">
      ${greeting} you're registered for this contest, and it begins shortly.
      Get your editor ready and head to the contest page a few minutes early.
    </p>

    <!-- Details card -->
    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="
      background-color: ${colors.surface};
      border: 1px solid ${colors.border};
      border-radius: 8px;
      margin-bottom: 28px;
    ">
      <tr>
        <td style="padding: 12px 18px;">
          <table cellpadding="0" cellspacing="0" border="0" width="100%">
            ${detailRow("Starts", escapeHtml(formatIST(startTime)))}
            ${detailRow("Duration", escapeHtml(formatDuration(durationMins)))}
            ${detailRow("Problems", String(problemCount))}
            ${detailRow("Format", `${escapeHtml(contestType.charAt(0) + contestType.slice(1).toLowerCase())} · ${rated ? "Rated" : "Unrated"}`)}
          </table>
        </td>
      </tr>
    </table>

    <!-- CTA button -->
    <table cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 28px;">
      <tr>
        <td style="background-color: ${colors.accent}; border-radius: 8px;">
          <a href="${contestUrl}" style="
            display: inline-block;
            padding: 13px 28px;
            font-size: ${font.sizeBase};
            font-weight: 600;
            color: ${colors.white};
            text-decoration: none;
            font-family: ${font.family};
            letter-spacing: 0.01em;
          ">Open the contest</a>
        </td>
      </tr>
    </table>

    <p style="
      margin: 0 0 6px;
      font-size: ${font.sizeTiny};
      color: ${colors.textMuted};
      font-family: ${font.family};
      line-height: 1.6;
    ">Times are shown in IST; the contest page shows them in your own timezone.</p>
    <p style="
      margin: 0;
      font-size: ${font.sizeTiny};
      color: ${colors.textMuted};
      font-family: ${font.family};
      line-height: 1.6;
    ">
      You got this because you registered for the contest.
      <a href="${unsubscribeUrl}" style="color: ${colors.textSecondary};">Unsubscribe from contest emails</a>.
    </p>
  `;

  return wrapEmail(body, `${contestTitle} starts in 30 minutes`);
};
