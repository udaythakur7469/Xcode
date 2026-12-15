// Shared inline style constants for all Xcode transactional emails.
// Email clients strip external CSS — everything must be inline.
// Color palette sourced from globals.css dark theme (the site default).

export const colors = {
  background: "#1c1c1e", // --background (dark)
  surface: "#2b2b2e", // --secondary / --muted
  border: "#3a3a3e",
  textPrimary: "#ffffff", // --foreground
  textSecondary: "#a3a3b3", // --muted-foreground
  textMuted: "#8a8a96",
  accent: "#22c55e", // --brand
  accentHover: "#16a34a", // --brand-dim
  brandMuted: "#1d3028", // --brand-muted, flattened for email clients
  brandBorder: "#1e5c36",
  danger: "#e63946",
  success: "#22c55e",
  warning: "#f0ad4e",
  white: "#ffffff",
} as const;

export const font = {
  family:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  sizeBase: "14px",
  sizeSmall: "12px",
  sizeTiny: "11px",
  lineHeight: "1.7",
} as const;

export const mono = "'SFMono-Regular', Menlo, Consolas, 'Courier New', monospace";

export const escapeHtml = (v: string): string =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Syntax colours for the editor cards
export const syn = {
  kw: (t: string) => `<span style="color:#c792ea;">${t}</span>`,
  fn: (t: string) => `<span style="color:#82aaff;">${t}</span>`,
  str: (t: string) => `<span style="color:#a5e075;">${t}</span>`,
  num: (t: string) => `<span style="color:#f7a76c;">${t}</span>`,
  com: (t: string) => `<span style="color:#6f7385;">${t}</span>`,
};

// Mono pill badge, as on the homepage hero
export const badge = (text: string): string => `
  <span style="display:inline-block;padding:6px 14px;border-radius:999px;border:1px solid ${colors.brandBorder};background-color:${colors.brandMuted};color:${colors.accent};font-family:${mono};font-size:12px;">&#9679;&nbsp; ${text}</span>`;

export const heading = (lead: string, highlight: string): string => `
  <h1 style="margin:18px 0 12px;font-family:${font.family};font-size:30px;line-height:1.2;font-weight:800;letter-spacing:-0.6px;color:${colors.white};">${lead} <span style="color:${colors.accent};">${highlight}</span></h1>`;

export const text = (html: string): string => `
  <p style="margin:0 0 24px;font-family:${font.family};font-size:${font.sizeBase};line-height:${font.lineHeight};color:${colors.textSecondary};">${html}</p>`;

export const button = (url: string, label: string): string => `
  <table cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr>
    <td bgcolor="${colors.accentHover}" style="border-radius:8px;background-color:${colors.accentHover};">
      <a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 30px;font-family:${font.family};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;">${label} &rarr;</a>
    </td>
  </tr></table>`;

export const editor = (file: string, lines: string[]): string => `
  <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#141416" style="margin:0 0 24px;background-color:#141416;border:1px solid ${colors.border};border-radius:10px;">
    <tr><td style="padding:10px 14px;border-bottom:1px solid ${colors.border};font-family:${mono};font-size:11px;color:${colors.textMuted};">
      <span style="color:#ff5f57;">&#9679;</span> <span style="color:#febc2e;">&#9679;</span> <span style="color:#28c840;">&#9679;</span>&nbsp;&nbsp; ${file}
    </td></tr>
    <tr><td style="padding:12px 14px;">
      <table cellpadding="0" cellspacing="0" border="0">${lines
        .map((l, i) => `<tr><td valign="top" style="width:24px;font-family:${mono};font-size:12px;line-height:1.9;color:#4d4f5c;">${i + 1}</td><td style="font-family:${mono};font-size:12px;line-height:1.9;color:#d6d8e0;">${l}</td></tr>`)
        .join("")}</table>
    </td></tr>
  </table>`;

export const linkFallback = (url: string): string => `
  <p style="margin:0 0 6px;font-family:${font.family};font-size:${font.sizeTiny};color:${colors.textMuted};">If the button doesn't work, copy this link into your browser:</p>
  <p style="margin:0;padding:8px 10px;border-radius:6px;border:1px solid ${colors.border};background-color:${colors.surface};font-family:${mono};font-size:${font.sizeTiny};word-break:break-all;color:${colors.accent};">${escapeHtml(url)}</p>`;

// Wraps every email in a consistent outer shell with header + footer
export const wrapEmail = (
  bodyHtml: string,
  previewText: string = "",
  footerNote: string = "You received this email because an action was taken on your Xcode account. If this wasn't you, you can safely ignore this email.",
): string => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
  <meta name="color-scheme" content="dark" />
  <meta name="supported-color-schemes" content="dark" />
  <title>Xcode</title>
</head>
<body style="
  margin: 0;
  padding: 0;
  background-color: ${colors.background};
  font-family: ${font.family};
  -webkit-font-smoothing: antialiased;
">

  ${previewText ? `<span style="display:none;max-height:0;overflow:hidden;">${previewText}</span>` : ""}

  <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${colors.background}" style="background-color:${colors.background};">
    <tr>
      <td align="center" style="padding: 0;">

        <!-- Email card -->
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="
          max-width: 600px;
          background-color: ${colors.background};
        ">

          <tr><td height="4" bgcolor="${colors.accent}" style="height:4px;line-height:4px;font-size:0;background-color:${colors.accent};background-image:linear-gradient(90deg,${colors.accent},${colors.brandBorder});">&nbsp;</td></tr>

          <!-- Header bar -->
          <tr>
            <td style="padding: 20px 20px; border-bottom: 1px solid ${colors.border};">
              <span style="font-family: ${font.family}; font-size: 22px; font-weight: 800; letter-spacing: 1px; color: ${colors.white};"><span style="color: ${colors.accent};">X</span>CODE</span>
              <span style="float:right; padding-top:6px; font-family:${mono}; font-size:11px; color:${colors.textMuted};">// solve &middot; revise &middot; repeat</span>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 28px 20px;">
              ${bodyHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="
              border-top: 1px solid ${colors.border};
              padding: 20px;
              background-color: ${colors.background};
            ">
              <p style="
                margin: 0 0 4px;
                font-size: ${font.sizeTiny};
                color: ${colors.textMuted};
                font-family: ${font.family};
                line-height: 1.6;
              ">
                ${footerNote}
              </p>
              <p style="
                margin: 0;
                font-size: ${font.sizeTiny};
                color: ${colors.textMuted};
                font-family: ${font.family};
              ">
                &copy; ${new Date().getFullYear()} Xcode. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
        <!-- End email card -->

      </td>
    </tr>
  </table>

</body>
</html>
`;
