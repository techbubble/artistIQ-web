import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

let transport: Transporter | null = null;

function getTransport() {
  if (!transport) {
    const [SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD] = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD"].map((k) => process.env[k]?.trim());
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD) throw new Error("SMTP is not configured");
    const port = Number(SMTP_PORT ?? 587);
    transport = nodemailer.createTransport({
      host: SMTP_HOST, port, secure: port === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
    });
  }
  return transport;
}

export async function sendOtpEmail(to: string, code: string) {
  const from = process.env.SMTP_FROM?.trim() || `artistIQ <${process.env.SMTP_USER?.trim()}>`;
  await getTransport().sendMail({
    from, to,
    subject: `${code} is your artistIQ sign-in code`,
    text: `Your artistIQ sign-in code is ${code}\n\nIt expires in 10 minutes. If you did not request it, ignore this email.`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:420px;margin:auto;padding:24px;color:#121110">
<p style="margin:0 0 16px">Your artistIQ sign-in code:</p>
<p style="font-size:32px;letter-spacing:8px;font-weight:700;margin:0 0 16px">${code}</p>
<p style="color:#6b6458;font-size:13px;margin:0">It expires in 10 minutes. If you did not request it, ignore this email.</p></div>`,
  });
}
