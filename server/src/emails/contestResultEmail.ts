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
  font,
  mono,
} from "./emailStyles.js";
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
  <td width="50%" style="padding:10px 12px;border:1px solid ${colors.brandBorder};border-radius:8px;">
    <div style="font-family:${font.family};font-size:${font.sizeTiny};color:${colors.textSecondary};">${label}</div>
    <div style="font-family:${mono};font-size:13px;color:${colors.white};padding-top:3px;">${value}</div>
  </td>`;

const statRow = (left: string, right: string, spaced: boolean): string => `
  <table width="100%" cellpadding="0" cellspacing="0" border="0"${spaced ? ' style="margin-top:8px;"' : ""}><tr>
    ${left}
    <td width="8">&nbsp;</td>
    ${right}
  </tr></table>`;

const ratingCell = ({
  rated,
  ratingAfter,
  ratingDelta,
}: ContestResultEmailOptions): string => {
  if (!rated || ratingAfter === null || ratingDelta === null) {
    return statCell("Rating", "Unrated");
  }

  const color =
    ratingDelta > 0
      ? colors.success
      : ratingDelta < 0
        ? colors.danger
        : colors.textSecondary;
  const sign = ratingDelta > 0 ? "+" : "";

  return statCell(
    "Rating",
    `${ratingAfter} <span style="color:${color};">${sign}${ratingDelta}</span>`,
  );
};

const ratingBlock = ({
  rated,
  ratingBefore,
  ratingAfter,
  titleName,
}: ContestResultEmailOptions): string => {
  if (!rated || ratingBefore === null || ratingAfter === null) {
    return text("This contest didn't change anyone's rating.");
  }

  const lines = [
    `rating: ${syn.num(String(ratingBefore))} &rarr; ${syn.num(String(ratingAfter))}`,
  ];

  if (titleName) {
    lines.push(`title: ${syn.str(`"${escapeHtml(titleName)}"`)}`);
  }

  return editor("rating.ts", lines);
};

export const contestResultEmail = (
  options: ContestResultEmailOptions,
): string => {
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
    ${badge("contest results")}
    ${heading("Your results", "are in.")}
    ${text(`${greeting}<br>Here's how you did in <strong style="color:${colors.white};">${escapeHtml(contestTitle)}</strong>.`)}

    <!-- Result card, like a judged submission -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${colors.brandMuted}" style="margin:0 0 24px;background-color:${colors.brandMuted};border-radius:10px;">
      <tr><td style="padding:16px;">
        <div style="font-family:${font.family};font-size:${font.sizeTiny};letter-spacing:0.08em;text-transform:uppercase;color:${colors.textSecondary};">Final rank</div>
        <div style="font-family:${font.family};font-size:40px;font-weight:800;line-height:1.2;color:${colors.accent};">${rank === null ? "&mdash;" : `#${rank}`}</div>
        <div style="font-family:${font.family};font-size:${font.sizeSmall};color:${colors.textSecondary};padding-bottom:14px;">of ${fieldSize} participants</div>
        ${statRow(statCell("Solved", `${solvedCount}/${totalProblems}`), statCell("Points", String(totalPoints)), false)}
        ${statRow(statCell("Penalty", `${penaltyMins} min`), ratingCell(options), true)}
      </td></tr>
    </table>

    ${ratingBlock(options)}
    ${button(leaderboardUrl, "View the leaderboard")}
    ${linkFallback(leaderboardUrl)}`;

  const footerNote = `You received this email because you took part in this contest. <a href="${escapeHtml(unsubscribeUrl)}" style="color:${colors.textSecondary};">Unsubscribe from contest emails</a>.`;

  const preview =
    rank === null
      ? `${contestTitle} results are in`
      : `${contestTitle}: you finished #${rank}`;

  return wrapEmail(body, escapeHtml(preview), footerNote);
};
