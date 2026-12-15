import {
  wrapEmail,
  badge,
  heading,
  text,
  escapeHtml,
  colors,
  font,
  mono,
} from "./emailStyles.js";

interface PasswordResetSuccessEmailOptions {
  name: string | null;
}

export const passwordResetSuccessEmail = ({
  name,
}: PasswordResetSuccessEmailOptions): string => {
  const greeting = name ? `Hi ${escapeHtml(name)},` : "Hi,";
  const now = new Date().toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });

  const stat = (label: string, value: string) => `
    <td width="50%" style="padding:10px 12px;border:1px solid ${colors.brandBorder};border-radius:8px;">
      <div style="font-family:${font.family};font-size:11px;color:${colors.textSecondary};">${label}</div>
      <div style="font-family:${mono};font-size:13px;color:${colors.white};padding-top:3px;">${value}</div>
    </td>`;

  const body = `
    ${badge("account security")}
    ${heading("Password", "updated.")}
    ${text(`${greeting}<br>Your Xcode password was changed. You can now sign in with the new one.`)}

    <!-- Verdict card, like a judged submission -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${colors.brandMuted}" style="margin:0 0 20px;background-color:${colors.brandMuted};border-radius:10px;">
      <tr><td style="padding:16px;">
        <div style="font-family:${font.family};font-size:22px;font-weight:800;color:${colors.accent};padding-bottom:12px;">&#10003; Accepted</div>
        <table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          ${stat("Action", "Password reset")}
          <td width="8">&nbsp;</td>
          ${stat("Time", `${now} IST`)}
        </tr></table>
      </td></tr>
    </table>

    <p style="margin:0;padding:14px 16px;border-radius:8px;border:1px solid #6b2a32;background-color:#33222a;font-family:${font.family};font-size:${font.sizeSmall};line-height:1.6;color:#ff9aa2;">
      <strong>Didn't do this?</strong> Your account may be compromised. Reset your password again immediately.
    </p>`;

  return wrapEmail(
    body,
    "Your Xcode password has been changed",
    "You received this security notice because the password on your Xcode account changed.",
  );
};
