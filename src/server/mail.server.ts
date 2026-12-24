import { writeFile } from 'node:fs/promises';

import { env } from '@/server/env.server';

export type Mail = { to: string; subject: string; html: string; text: string };

export async function sendMail(mail: Mail) {
    const { MAIL_FILE, RESEND_API_KEY, FROM_EMAIL } = env();
    if (MAIL_FILE) {
        await writeFile(MAIL_FILE, JSON.stringify(mail));
        return;
    }
    if (!RESEND_API_KEY || !FROM_EMAIL)
        throw new Error('RESEND_API_KEY and FROM_EMAIL are needed to send email');
    const answer = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: FROM_EMAIL, ...mail }),
        signal: AbortSignal.timeout(10_000),
    });
    if (!answer.ok) throw new Error(`Resend answered ${answer.status}: ${await answer.text()}`);
}
