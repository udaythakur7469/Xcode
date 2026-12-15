import {
  wrapEmail,
  badge,
  heading,
  text,
  button,
  editor,
  linkFallback,
  escapeHtml,
  syn,
} from "./emailStyles.js";

interface ForgotPasswordEmailOptions {
  resetUrl: string;
  name: string | null;
}

export const forgotPasswordEmail = ({
  resetUrl,
  name,
}: ForgotPasswordEmailOptions): string => {
  const greeting = name ? `Hi ${escapeHtml(name)},` : "Hi,";

  const body = `
    ${badge("password reset")}
    ${heading("Let's debug your", "login.")}
    ${text(`${greeting}<br>We received a request to reset your Xcode password. Choose a new one below.`)}
    ${button(resetUrl, "Reset my password")}
    ${editor("reset_password.py", [
      `${syn.kw("def")} ${syn.fn("reset")}(link):`,
      `&nbsp;&nbsp;&nbsp;&nbsp;${syn.kw("assert")} link.age &lt; ${syn.num("30")}&nbsp; ${syn.com("# minutes")}`,
      `&nbsp;&nbsp;&nbsp;&nbsp;${syn.kw("assert")} link.uses == ${syn.num("0")}&nbsp; ${syn.com("# single use")}`,
      `&nbsp;&nbsp;&nbsp;&nbsp;${syn.kw("return")} ${syn.str('"new password"')}`,
    ])}
    ${text("This link expires in 30 minutes and works once. Didn't request it? Ignore this email and your password will not change.")}
    ${linkFallback(resetUrl)}`;

  return wrapEmail(
    body,
    "Reset your Xcode password — link expires in 30 minutes",
  );
};
