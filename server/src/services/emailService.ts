import { MailtrapClient } from "mailtrap";

const mailtrap = new MailtrapClient({
  token: process.env.MAILTRAP_TOKEN!,
});

export const sendEmail = async (
  to: string,
  subject: string,
  html: string,
  fromName: string = "Xcode",
): Promise<void> => {
  await mailtrap.send({
    from: { email: process.env.MAILTRAP_FROM_EMAIL!, name: fromName },
    to: [{ email: to }],
    subject,
    html,
  });
};
