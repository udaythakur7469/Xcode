import { wrapEmail, colors, font } from "./emailStyles.js";
import { escapeHtml } from "../utils/escapeHtml.js";

interface ContestResultEmailOptions {
  name: string | null;
  contestTitle: string;
  rank: number | null;
  fieldSize: number;
  solvedCount: number;
  totalProblems: number;
  penaltyMins: number;
  totalPoints: number;
  rated: boolean;
  ratingBefore: number | null;
  ratingAfter: number | null;
  ratingDelta: number | null;
  titleName: string | null;
  leaderboardUrl: string;
  unsubscribeUrl: string;
}

const statCell = (label: string, value: string): string => `
  <td align="center" style="padding: 14px 8px; border-right: 1px solid ${colors.border};">
    <div style="font-size: 20px; font-weight: 700; color: ${colors.textPrimary}; font-family: ${font.family};">${value}</div>
    <div style="font-size: ${font.sizeTiny}; color: ${colors.textMuted}; font-family: ${font.family}; letter-spacing: 0.06em; text-transform: uppercase; margin-top: 2px;">${label}</div>
  </td>`;

const ratingBlock = (options: ContestResultEmailOptions): string => {
  const { rated, ratingBefore, ratingAfter, ratingDelta, titleName } = options;

  if (!rated || ratingBefore === null || ratingAfter === null || ratingDelta === null) {
    return `
      <p style="margin: 0 0 28px; font-size: ${font.sizeBase}; color: ${colors.textSecondary}; font-family: ${font.family}; line-height: ${font.lineHeight};">
        This contest didn't change anyone's rating.
      </p>`;
  }

  const color = ratingDelta > 0 ? colors.success : ratingDelta < 0 ? colors.accent : colors.textSecondary;
  const sign = ratingDelta > 0 ? "+" : "";

  return `
    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="
      background-color: ${colors.surface};
      border: 1px solid ${colors.border};
      border-radius: 8px;
      margin-bottom: 28px;
    ">
      <tr>
        <td style="padding: 16px 18px;">
          <div style="font-size: ${font.sizeTiny}; color: ${colors.textMuted}; font-family: ${font.family}; letter-spacing: 0.06em; text-transform: uppercase;">Rating</div>
          <div style="margin-top: 4px; font-family: ${font.family};">
            <span style="font-size: 22px; font-weight: 700; color: ${colors.textPrimary};">${ratingAfter}</span>
            <span style="font-size: ${font.sizeBase}; font-weight: 700; color: ${color}; margin-left: 8px;">${sign}${ratingDelta}</span>
            <span style="font-size: ${font.sizeSmall}; color: ${colors.textMuted}; margin-left: 8px;">from ${ratingBefore}</span>
          </div>
          ${titleName ? `<div style="margin-top: 6px; font-size: ${font.sizeSmall}; color: ${colors.textSecondary}; font-family: ${font.family};">Title: <strong style="color: ${colors.textPrimary};">${escapeHtml(titleName)}</strong></div>` : ""}
        </td>
      </tr>
    </table>`;
};

export const contestResultEmail = (options: ContestResultEmailOptions): string => {
  const {
    name,
    contestTitle,
    rank,
    fieldSize,
    solvedCount,
    totalProblems,
    penaltyMins,
    totalPoints,
    leaderboardUrl,
    unsubscribeUrl,
  } = options;
  const greeting = name ? `Hi ${escapeHtml(name)},` : "Hi,";

  const body = `
    <h1 style="
      margin: 0 0 8px;
      font-size: 22px;
      font-weight: 600;
      color: ${colors.textPrimary};
      font-family: ${font.family};
      letter-spacing: -0.3px;
    ">Your results are in</h1>

    <p style="
      margin: 0 0 24px;
      font-size: ${font.sizeBase};
      color: ${colors.textSecondary};
      font-family: ${font.family};
      line-height: ${font.lineHeight};
    ">
      ${greeting} here's how you did in <strong style="color: ${colors.textPrimary};">${escapeHtml(contestTitle)}</strong>.
    </p>

    <!-- Rank -->
    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom: 16px;">
      <tr>
        <td align="center" style="
          background-color: ${colors.textPrimary};
          border-radius: 10px;
          padding: 22px 16px;
        ">
          <div style="font-size: ${font.sizeTiny}; color: ${colors.textMuted}; font-family: ${font.family}; letter-spacing: 0.1em; text-transform: uppercase;">Final rank</div>
          <div style="font-size: 40px; font-weight: 700; color: ${colors.white}; font-family: ${font.family}; line-height: 1.2;">${rank === null ? "—" : `#${rank}`}</div>
          <div style="font-size: ${font.sizeSmall}; color: ${colors.textMuted}; font-family: ${font.family};">of ${fieldSize} participants</div>
        </td>
      </tr>
    </table>

    <!-- Stats -->
    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="
      border: 1px solid ${colors.border};
      border-radius: 8px;
      margin-bottom: 16px;
    ">
      <tr>
        ${statCell("Solved", `${solvedCount}/${totalProblems}`)}
        ${statCell("Points", String(totalPoints))}
        <td align="center" style="padding: 14px 8px;">
          <div style="font-size: 20px; font-weight: 700; color: ${colors.textPrimary}; font-family: ${font.family};">${penaltyMins}</div>
          <div style="font-size: ${font.sizeTiny}; color: ${colors.textMuted}; font-family: ${font.family}; letter-spacing: 0.06em; text-transform: uppercase; margin-top: 2px;">Penalty (min)</div>
        </td>
      </tr>
    </table>

    ${ratingBlock(options)}

    <!-- CTA button -->
    <table cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 28px;">
      <tr>
        <td style="background-color: ${colors.accent}; border-radius: 8px;">
          <a href="${leaderboardUrl}" style="
            display: inline-block;
            padding: 13px 28px;
            font-size: ${font.sizeBase};
            font-weight: 600;
            color: ${colors.white};
            text-decoration: none;
            font-family: ${font.family};
            letter-spacing: 0.01em;
          ">View the leaderboard</a>
        </td>
      </tr>
    </table>

    <p style="
      margin: 0;
      font-size: ${font.sizeTiny};
      color: ${colors.textMuted};
      font-family: ${font.family};
      line-height: 1.6;
    ">
      You got this because you took part in the contest.
      <a href="${unsubscribeUrl}" style="color: ${colors.textSecondary};">Unsubscribe from contest emails</a>.
    </p>
  `;

  return wrapEmail(body, `${contestTitle} — you finished ${rank === null ? "" : `#${rank}`}`.trim());
};
