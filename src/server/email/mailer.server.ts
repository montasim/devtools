import { Resend } from 'resend';

import { env } from '../env.server';

const resend = new Resend(env.RESEND_API_KEY);

export interface Mail {
    to: string;
    subject: string;
    html: string;
    text: string;
    replyTo?: string;
}

/** Thin wrapper so the rest of the app depends on `sendMail`, not on Resend directly. */
export async function sendMail(mail: Mail): Promise<void> {
    const { error } = await resend.emails.send({
        from: env.FROM_EMAIL,
        to: mail.to,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        replyTo: mail.replyTo,
    });
    if (error) throw new Error(`Email could not be sent: ${error.message}`);
}
