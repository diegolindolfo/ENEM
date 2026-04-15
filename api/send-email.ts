import type { VercelRequest, VercelResponse } from "@vercel/node";
import { verifyToken } from "./_lib/firebase-admin";
import nodemailer from "nodemailer";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await verifyToken(req.headers.authorization as string);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const { to, bcc, subject, html } = req.body;

    if ((!to && !bcc) || !subject || !html) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    let transporter;
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    } else {
      // No SMTP configured — return a clear message instead of using Ethereal
      console.warn("SMTP not configured. Email will not be sent.");
      return res.status(200).json({ 
        success: false, 
        messageId: null, 
        warning: "SMTP não configurado. O e-mail não foi enviado." 
      });
    }

    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || '"Enem AI" <noreply@enemai.com>',
      to: to || undefined,
      bcc: bcc || undefined,
      subject,
      html,
    });

    console.log("Message sent: %s", info.messageId);
    res.status(200).json({ success: true, messageId: info.messageId });
  } catch (error) {
    console.error("Error sending email:", error);
    res.status(500).json({ error: "Failed to send email" });
  }
}
