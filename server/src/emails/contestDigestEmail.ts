import {
  wrapEmail,
  badge,
  heading,
  text,
  editor,
  syn,
  colors,
  font,
  mono,
} from "./emailStyles.js";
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

const severityStyle = (
  severity: DigestIssue["severity"],
): { label: string; bg: string; fg: string } =>
  severity === "CRITICAL"
    ? { label: "CRITICAL", bg: colors.danger, fg: colors.white }
    : { label: "WARNING", bg: colors.warning, fg: colors.background };

const pill = (label: string, bg: string, fg: string): string => `
  <span style="display:inline-block;background-color:${bg};color:${fg};border-radius:20px;padding:3px 10px;font-size:${font.sizeTiny};font-weight:700;letter-spacing:0.06em;font-family:${font.family};">${label}</span>`;

const sectionLabel = (label: string): string => `
  <div style="margin:0 0 12px;font-family:${font.family};font-size:${font.sizeSmall};font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${colors.textSecondary};">${label}</div>`;

const statCell = (
  label: string,
  value: string,
  valueColor: string = colors.white,
): string => `
  <td width="50%" style="padding:10px 12px;border:1px solid ${colors.border};border-radius:8px;">
    <div style="font-family:${font.family};font-size:${font.sizeTiny};color:${colors.textSecondary};">${label}</div>
    <div style="font-family:${mono};font-size:13px;color:${valueColor};padding-top:3px;">${value}</div>
  </td>`;

const statRow = (left: string, right: string, spaced: boolean): string => `
  <table width="100%" cellpadding="0" cellspacing="0" border="0"${spaced ? ' style="margin-top:8px;"' : ""}><tr>
    ${left}
    <td width="8">&nbsp;</td>
    ${right}
  </tr></table>`;

export const issueCard = (issue: DigestIssue): string => {
  const { label, bg, fg } = severityStyle(issue.severity);
  const state = issue.isOpen
    ? `<span style="color:${colors.danger};font-weight:700;">&#9679; Needs attention</span>`
    : `<span style="color:${colors.success};font-weight:700;">&#10003; Handled automatically</span>`;
  const repeats =
    issue.occurrences > 1
      ? ` &middot; occurred ${issue.occurrences} times`
      : "";

  return `
    <table cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${colors.surface}" style="
      background-color:${colors.surface};
      border:1px solid ${colors.border};
      border-left:4px solid ${bg};
      margin-bottom:12px;
    ">
      <tr>
        <td style="padding:14px 16px;">
          <div style="margin-bottom:8px;">${pill(label, bg, fg)}</div>
          <div style="font-size:${font.sizeBase};font-weight:700;color:${colors.white};font-family:${font.family};">${escapeHtml(issue.title)}</div>
          ${issue.contestTitle ? `<div style="font-size:${font.sizeSmall};color:${colors.textSecondary};font-family:${font.family};margin-top:2px;">${escapeHtml(issue.contestTitle)}</div>` : ""}
          <div style="font-size:${font.sizeSmall};color:${colors.textSecondary};font-family:${font.family};line-height:1.6;margin-top:8px;">${escapeHtml(issue.message)}</div>
          <div style="font-size:${font.sizeTiny};color:${colors.textMuted};font-family:${font.family};margin-top:8px;line-height:1.6;">
            ${state}${repeats}<br/>
            First seen ${escapeHtml(formatIST(issue.firstSeenAt))} &middot; last seen ${escapeHtml(formatIST(issue.lastSeenAt))}<br/>
            <span style="font-family:${mono};">${escapeHtml(formatUTC(issue.lastSeenAt))}</span>
          </div>
          <div style="font-size:${font.sizeSmall};color:${colors.textSecondary};font-family:${font.family};margin-top:10px;padding-top:10px;border-top:1px solid ${colors.border};line-height:1.6;">
            <strong style="color:${colors.white};">Next step:</strong> ${escapeHtml(issue.nextStep)}
          </div>
        </td>
      </tr>
    </table>`;
};

export const contestDigestEmail = (data: ContestDigestData): string => {
  const critical = data.issues.filter((i) => i.severity === "CRITICAL").length;
  const warnings = data.issues.length - critical;
  const open = data.issues.filter((i) => i.isOpen).length;
  const healthy = data.issues.length === 0;
  const overdueTotal =
    data.overdue.notStarted + data.overdue.notEnded + data.overdue.notSettled;

  const banner = healthy
    ? `
      <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${colors.brandMuted}" style="margin:0 0 24px;background-color:${colors.brandMuted};border-radius:10px;">
        <tr><td style="padding:16px;">
          <div style="font-family:${font.family};font-size:22px;font-weight:800;color:${colors.accent};padding-bottom:6px;">&#10003; All healthy</div>
          <div style="font-family:${font.family};font-size:${font.sizeSmall};line-height:1.6;color:${colors.textSecondary};">
            No contest issues were recorded in the last 24 hours, and nothing is overdue.
          </div>
        </td></tr>
      </table>`
    : `
      <div style="margin-bottom:24px;">
        ${statRow(statCell("Critical", String(critical), critical > 0 ? colors.danger : colors.white), statCell("Warnings", String(warnings)), false)}
        ${statRow(statCell("Still open", String(open), open > 0 ? colors.danger : colors.success), statCell("Overdue now", String(overdueTotal)), true)}
      </div>`;

  const issues = healthy
    ? ""
    : `
      ${sectionLabel("Issues")}
      ${data.issues.map(issueCard).join("")}
      ${data.hiddenIssueCount > 0 ? `<p style="margin:0 0 24px;font-size:${font.sizeSmall};color:${colors.textMuted};font-family:${font.family};">&hellip;and ${data.hiddenIssueCount} more not shown.</p>` : ""}`;

  const overdueLine =
    overdueTotal === 0
      ? syn.str('"none"')
      : `${syn.num(String(overdueTotal))} ${syn.com(`// ${data.overdue.notStarted} to start, ${data.overdue.notEnded} to end, ${data.overdue.notSettled} to settle`)}`;

  const upcoming = data.upcoming.length
    ? data.upcoming
        .map(
          (c) =>
            `<div style="font-size:${font.sizeSmall};color:${colors.textSecondary};font-family:${font.family};padding:4px 0;"><strong style="color:${colors.white};">${escapeHtml(c.title)}</strong> &middot; ${escapeHtml(formatIST(c.startTime))}</div>`,
        )
        .join("")
    : `<div style="font-size:${font.sizeSmall};color:${colors.textMuted};font-family:${font.family};">No contests are scheduled.</div>`;

  const body = `
    ${badge("contest system report")}
    ${heading("Daily contest", "health.")}
    ${text(`${escapeHtml(data.dayLabel)} &middot; covering the last 24 hours`)}

    ${banner}
    ${issues}

    ${editor("last_24h.log", [
      `ended: ${syn.num(String(data.activity.contestsEnded))}`,
      `settled: ${syn.num(String(data.activity.contestsSettled))} ${syn.com(`// of ${data.activity.contestsEnded}`)}`,
      `rated: ${syn.num(String(data.activity.ratedContests))}`,
      `participants: ${syn.num(String(data.activity.participants))}`,
      `overdue: ${overdueLine}`,
    ])}

    ${sectionLabel("Coming up")}
    <div style="margin-bottom:24px;">${upcoming}</div>

    <p style="margin:0;font-size:${font.sizeTiny};color:${colors.textMuted};font-family:${font.family};line-height:1.6;">
      Generated ${escapeHtml(formatIST(data.generatedAt))}. A live view is always available at /api/contest/health.
    </p>`;

  const footerNote =
    "This is an operator email, sent once a day to the contest alert address.";

  return wrapEmail(
    body,
    `Contest system report: ${escapeHtml(data.dayLabel)}`,
    footerNote,
  );
};
