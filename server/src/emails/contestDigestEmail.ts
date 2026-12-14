import { wrapEmail, colors, font } from "./emailStyles.js";
import { escapeHtml } from "../utils/escapeHtml.js";
import { formatIST, formatUTC } from "../utils/contestTimeFormat.js";

// ─── contestDigestEmail ──────────────────────────────────────────────────
//
// The once-a-day operator email. Two shapes from one template: an issues
// report (grouped, with open vs. handled state and a suggested next step)
// and a short "all healthy" summary. Both end with the same 24-hour
// activity snapshot so the email is useful even on a quiet day.

export interface DigestIssue {
  severity: "CRITICAL" | "WARNING";
  title: string;
  message: string;
  contestTitle: string | null;
  occurrences: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
  isOpen: boolean;
  nextStep: string;
}

export interface DigestActivity {
  contestsEnded: number;
  contestsSettled: number;
  participants: number;
  ratedContests: number;
}

export interface DigestUpcoming {
  title: string;
  type: string;
  startTime: Date;
}

export interface ContestDigestData {
  dayLabel: string;
  generatedAt: Date;
  issues: DigestIssue[];
  hiddenIssueCount: number;
  activity: DigestActivity;
  overdue: { notStarted: number; notEnded: number; notSettled: number };
  upcoming: DigestUpcoming[];
}

const severityStyle = (severity: DigestIssue["severity"]): { label: string; bg: string } =>
  severity === "CRITICAL" ? { label: "CRITICAL", bg: colors.accent } : { label: "WARNING", bg: "#d97706" };

const pill = (label: string, bg: string): string => `
  <span style="display:inline-block;background-color:${bg};color:${colors.white};border-radius:20px;padding:3px 10px;font-size:${font.sizeTiny};font-weight:700;letter-spacing:0.06em;font-family:${font.family};">${label}</span>`;

const issueCard = (issue: DigestIssue): string => {
  const { label, bg } = severityStyle(issue.severity);
  const state = issue.isOpen
    ? `<span style="color:${colors.accent};font-weight:700;">● Needs attention</span>`
    : `<span style="color:${colors.success};font-weight:700;">✓ Handled automatically</span>`;
  const repeats = issue.occurrences > 1 ? ` · occurred ${issue.occurrences} times` : "";

  return `
    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="
      border: 1px solid ${colors.border};
      border-left: 4px solid ${bg};
      border-radius: 8px;
      margin-bottom: 12px;
    ">
      <tr>
        <td style="padding: 14px 16px;">
          <div style="margin-bottom: 8px;">${pill(label, bg)}</div>
          <div style="font-size: ${font.sizeBase};font-weight:600;color:${colors.textPrimary};font-family:${font.family};">${escapeHtml(issue.title)}</div>
          ${issue.contestTitle ? `<div style="font-size:${font.sizeSmall};color:${colors.textSecondary};font-family:${font.family};margin-top:2px;">${escapeHtml(issue.contestTitle)}</div>` : ""}
          <div style="font-size:${font.sizeSmall};color:${colors.textSecondary};font-family:${font.family};line-height:1.6;margin-top:8px;">${escapeHtml(issue.message)}</div>
          <div style="font-size:${font.sizeTiny};color:${colors.textMuted};font-family:${font.family};margin-top:8px;line-height:1.6;">
            ${state}${repeats}<br/>
            First seen ${escapeHtml(formatIST(issue.firstSeenAt))} · last seen ${escapeHtml(formatIST(issue.lastSeenAt))}<br/>
            <span style="color:${colors.textMuted};">${escapeHtml(formatUTC(issue.lastSeenAt))}</span>
          </div>
          <div style="font-size:${font.sizeSmall};color:${colors.textPrimary};font-family:${font.family};margin-top:10px;padding-top:10px;border-top:1px solid ${colors.border};line-height:1.6;">
            <strong>Next step:</strong> ${escapeHtml(issue.nextStep)}
          </div>
        </td>
      </tr>
    </table>`;
};

const statRow = (label: string, value: string): string => `
  <tr>
    <td style="padding:7px 0;font-size:${font.sizeSmall};color:${colors.textMuted};font-family:${font.family};">${label}</td>
    <td align="right" style="padding:7px 0;font-size:${font.sizeBase};font-weight:600;color:${colors.textPrimary};font-family:${font.family};">${value}</td>
  </tr>`;

export const contestDigestEmail = (data: ContestDigestData): string => {
  const critical = data.issues.filter((i) => i.severity === "CRITICAL").length;
  const warnings = data.issues.length - critical;
  const open = data.issues.filter((i) => i.isOpen).length;
  const healthy = data.issues.length === 0;
  const overdueTotal = data.overdue.notStarted + data.overdue.notEnded + data.overdue.notSettled;

  const banner = healthy
    ? `
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:${colors.surface};border:1px solid ${colors.border};border-left:4px solid ${colors.success};border-radius:8px;margin-bottom:24px;">
        <tr><td style="padding:16px 18px;">
          <div style="font-size:18px;font-weight:700;color:${colors.success};font-family:${font.family};">All healthy</div>
          <div style="font-size:${font.sizeSmall};color:${colors.textSecondary};font-family:${font.family};line-height:1.6;margin-top:4px;">
            No contest issues were recorded in the last 24 hours, and nothing is overdue.
          </div>
        </td></tr>
      </table>`
    : `
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom:24px;border:1px solid ${colors.border};border-radius:8px;">
        <tr>
          <td align="center" style="padding:14px 8px;border-right:1px solid ${colors.border};">
            <div style="font-size:22px;font-weight:700;color:${critical > 0 ? colors.accent : colors.textPrimary};font-family:${font.family};">${critical}</div>
            <div style="font-size:${font.sizeTiny};color:${colors.textMuted};font-family:${font.family};letter-spacing:0.06em;text-transform:uppercase;">Critical</div>
          </td>
          <td align="center" style="padding:14px 8px;border-right:1px solid ${colors.border};">
            <div style="font-size:22px;font-weight:700;color:${colors.textPrimary};font-family:${font.family};">${warnings}</div>
            <div style="font-size:${font.sizeTiny};color:${colors.textMuted};font-family:${font.family};letter-spacing:0.06em;text-transform:uppercase;">Warnings</div>
          </td>
          <td align="center" style="padding:14px 8px;">
            <div style="font-size:22px;font-weight:700;color:${open > 0 ? colors.accent : colors.success};font-family:${font.family};">${open}</div>
            <div style="font-size:${font.sizeTiny};color:${colors.textMuted};font-family:${font.family};letter-spacing:0.06em;text-transform:uppercase;">Still open</div>
          </td>
        </tr>
      </table>`;

  const issues = healthy
    ? ""
    : `
      <div style="font-size:${font.sizeSmall};font-weight:700;color:${colors.textPrimary};font-family:${font.family};letter-spacing:0.06em;text-transform:uppercase;margin-bottom:12px;">Issues</div>
      ${data.issues.map(issueCard).join("")}
      ${data.hiddenIssueCount > 0 ? `<p style="margin:0 0 24px;font-size:${font.sizeSmall};color:${colors.textMuted};font-family:${font.family};">…and ${data.hiddenIssueCount} more not shown.</p>` : ""}`;

  const upcoming = data.upcoming.length
    ? data.upcoming
        .map(
          (c) =>
            `<div style="font-size:${font.sizeSmall};color:${colors.textSecondary};font-family:${font.family};padding:4px 0;"><strong style="color:${colors.textPrimary};">${escapeHtml(c.title)}</strong> · ${escapeHtml(formatIST(c.startTime))}</div>`,
        )
        .join("")
    : `<div style="font-size:${font.sizeSmall};color:${colors.textMuted};font-family:${font.family};">No contests are scheduled.</div>`;

  const body = `
    <h1 style="margin:0 0 4px;font-size:22px;font-weight:600;color:${colors.textPrimary};font-family:${font.family};letter-spacing:-0.3px;">Contest system report</h1>
    <p style="margin:0 0 24px;font-size:${font.sizeSmall};color:${colors.textMuted};font-family:${font.family};">${escapeHtml(data.dayLabel)} · covering the last 24 hours</p>

    ${banner}
    ${issues}

    <div style="font-size:${font.sizeSmall};font-weight:700;color:${colors.textPrimary};font-family:${font.family};letter-spacing:0.06em;text-transform:uppercase;margin:8px 0 8px;">Last 24 hours</div>
    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="border-top:1px solid ${colors.border};margin-bottom:24px;">
      ${statRow("Contests ended", String(data.activity.contestsEnded))}
      ${statRow("Settled successfully", `${data.activity.contestsSettled} of ${data.activity.contestsEnded}`)}
      ${statRow("Rated contests", String(data.activity.ratedContests))}
      ${statRow("Participants", String(data.activity.participants))}
      ${statRow("Overdue right now", overdueTotal === 0 ? "None" : `${overdueTotal} (${data.overdue.notStarted} to start, ${data.overdue.notEnded} to end, ${data.overdue.notSettled} to settle)`)}
    </table>

    <div style="font-size:${font.sizeSmall};font-weight:700;color:${colors.textPrimary};font-family:${font.family};letter-spacing:0.06em;text-transform:uppercase;margin-bottom:8px;">Coming up</div>
    <div style="margin-bottom:24px;">${upcoming}</div>

    <p style="margin:0;font-size:${font.sizeTiny};color:${colors.textMuted};font-family:${font.family};line-height:1.6;">
      Generated ${escapeHtml(formatIST(data.generatedAt))}. A live view is always available at /api/contest/health.
    </p>
  `;

  return wrapEmail(body, `Contest system report — ${data.dayLabel}`);
};
