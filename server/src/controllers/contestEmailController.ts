import { optOutOfContestEmails, verifyUnsubscribeToken } from "../services/contestEmailService.js";
import { escapeHtml } from "../utils/escapeHtml.js";
import logger from "../configs/loggerConfig.js";

// ─── contestEmailController ──────────────────────────────────────────────
//
// The one-click unsubscribe link in every contest email. No login needed —
// the signed token in the link is the proof — and the response is a small
// self-contained HTML page, since the user arrives here straight from
// their inbox.

const page = (heading: string, message: string): string => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Xcode — ${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:48px 16px;background:#f2f2f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="max-width:420px;margin:0 auto;background:#ffffff;border:1px solid #e6e6e6;border-radius:12px;padding:32px;text-align:center;">
    <h1 style="margin:0 0 12px;font-size:20px;color:#1c1c1e;">${escapeHtml(heading)}</h1>
    <p style="margin:0;font-size:14px;line-height:1.7;color:#74747b;">${escapeHtml(message)}</p>
  </div>
</body>
</html>`;

// GET /api/contest/email/unsubscribe?u=<userId>&t=<token>
export const unsubscribeFromContestEmails = async (req, res) => {
  const userId = parseInt(req.query.u as string);
  const token = req.query.t;

  if (!userId || typeof token !== "string" || !verifyUnsubscribeToken(userId, token)) {
    return res
      .status(400)
      .type("html")
      .send(page("Invalid link", "This unsubscribe link isn't valid. Please use the link from your most recent contest email."));
  }

  try {
    await optOutOfContestEmails(userId);
    res
      .status(200)
      .type("html")
      .send(page("You're unsubscribed", "You won't receive contest reminder or result emails any more."));
  } catch (err) {
    logger.error(`[contestEmailController] Unsubscribe failed for user ${userId}: ${(err as Error).message}`);
    res
      .status(500)
      .type("html")
      .send(page("Something went wrong", "We couldn't update your preference right now. Please try again in a moment."));
  }
};
