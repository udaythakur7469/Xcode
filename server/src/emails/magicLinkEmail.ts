import {
  wrapEmail,
  badge,
  heading,
  text,
  button,
  editor,
  linkFallback,
  syn,
} from "./emailStyles.js";

interface MagicLinkEmailOptions {
  magicLinkUrl: string;
  email: string;
}

export const magicLinkEmail = ({
  magicLinkUrl,
}: MagicLinkEmailOptions): string => {
  const body = `
    ${badge("passwordless sign-in")}
    ${heading("One click and", "you're in.")}
    ${text("Use the button below to sign in to Xcode. No password needed.")}
    ${button(magicLinkUrl, "Sign in to Xcode")}
    ${editor("session.ts", [
      `${syn.kw("const")} link = {`,
      `&nbsp;&nbsp;expiresIn: ${syn.str('"15 minutes"')},`,
      `&nbsp;&nbsp;maxUses: ${syn.num("1")},`,
      `};`,
      syn.com("// expired? just request a new one"),
    ])}
    ${linkFallback(magicLinkUrl)}`;

  return wrapEmail(body, "Your Xcode sign-in link — expires in 15 minutes");
};
