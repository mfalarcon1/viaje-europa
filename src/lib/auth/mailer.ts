import 'server-only';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import nodemailer, { type Transporter } from 'nodemailer';

const GMAIL_USER = process.env.GMAIL_USER?.trim();
// Google muestra la contraseña de aplicación en grupos de 4 letras: se aceptan con o sin espacios.
const GMAIL_APP_PASSWORD = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '');
const gmailReady = Boolean(GMAIL_USER && GMAIL_APP_PASSWORD);

/** Solo en local o en pruebas (nunca en Vercel): guarda cada correo como archivo en esta carpeta. */
const DEV_OUTBOX = process.env.VERCEL ? undefined : process.env.MAIL_DEV_OUTBOX?.trim() || undefined;

/** El código por correo se ofrece solo si hay cómo mandarlo. */
export const emailCodeEnabled = gmailReady || Boolean(DEV_OUTBOX);

let transporter: Transporter | undefined;

function signInEmail(code: string) {
  const subject = `${code} es tu código para entrar a Europa 27`;
  const text = `Tu código para entrar a Europa 27 es ${code}.\n\nVence en 10 minutos. Si no lo pediste, ignora este correo.`;
  const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:420px;margin:0 auto;padding:24px;color:#0f172a">
  <p style="margin:0 0 12px">Tu código para entrar a <strong>Europa 27</strong> es:</p>
  <p style="margin:0 0 16px;font-size:32px;font-weight:700;letter-spacing:6px">${code}</p>
  <p style="margin:0;color:#475569;font-size:14px">Vence en 10 minutos. Si no lo pediste, ignora este correo.</p>
</div>`;
  return { subject, text, html };
}

/** Manda el código de 6 números para entrar. Lanza un error si no se pudo enviar. */
export async function sendSignInCode(email: string, code: string): Promise<void> {
  const message = signInEmail(code);
  if (gmailReady) {
    transporter ??= nodemailer.createTransport({
      service: 'gmail',
      auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
    });
    await transporter.sendMail({ from: { name: 'Europa 27', address: GMAIL_USER! }, to: email, ...message });
    return;
  }
  if (DEV_OUTBOX) {
    await mkdir(DEV_OUTBOX, { recursive: true });
    const file = path.join(DEV_OUTBOX, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`);
    await writeFile(file, JSON.stringify({ to: email, code, subject: message.subject }));
    return;
  }
  throw new Error('El código por correo no está configurado (faltan GMAIL_USER y GMAIL_APP_PASSWORD).');
}
