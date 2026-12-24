import SETTINGS from '@/data/tool-settings.json' with { type: 'json' };

export const EMAIL_TOOL = 'email-templates';

type EmailTemplate = { name: string; when: string; subject: string; body: string };

export const EMAIL_TEMPLATES: EmailTemplate[] = [
    {
        name: 'Applying for a role',
        when: 'Cold email to a hiring manager, resume attached',
        subject: 'Application: [Role] at [Company]',
        body: `Hi [Recipient],

I'm applying for the [Role] role at [Company]. My background is in [Your experience].

A few results that match what your team is looking for:
• [First result]
• [Second result]

My resume is attached, and you can see more of my work at [Your website].

Would you be open to a short call this week or next?

Best regards,
[Your name]`,
    },
    {
        name: 'Replying to a recruiter',
        when: 'A recruiter reached out and you want to move forward',
        subject: 'Re: [Role] at [Company]',
        body: `Hi [Recipient],

Thank you for reaching out. The [Role] position at [Company] sounds like a strong fit, and I'd like to learn more.

A quick summary of my background: [Your experience].

I'm available for a call on [First day] at [First time] or [Second day] at [Second time] ([Time zone]). If another time works better for you, let me know and I'll adjust.

Could you also share the salary range and what the interview process looks like?

Best regards,
[Your name]`,
    },
    {
        name: 'Following up on an application',
        when: '7 to 10 days after applying with no reply',
        subject: 'Following up: [Role] application',
        body: `Hi [Recipient],

I applied for the [Role] position at [Company] on [Application date] and wanted to check on the status of my application.

I'm still very interested in the role, especially [What interests you]. I'm happy to share more about my recent work or answer any questions.

Thank you for your time.

Best regards,
[Your name]`,
    },
    {
        name: 'Thank you after an interview',
        when: 'Within 24 hours of each interview round',
        subject: 'Thank you for the conversation',
        body: `Hi [Recipient],

Thank you for taking the time to speak with me about the [Role] position. I enjoyed learning about [Topic you discussed], and it made me even more excited about the work your team is doing.

Our conversation about [Challenge they mentioned] stayed with me. It's close to problems I've worked on before, such as [Similar work you did].

Please let me know if you need anything else from me. I look forward to hearing about the next steps.

Best regards,
[Your name]`,
    },
    {
        name: 'Asking for a referral',
        when: 'To someone you know at a company you’re applying to',
        subject: 'Quick question about [Company]',
        body: `Hi [Recipient],

I hope you're doing well. I noticed that [Company] is hiring for the [Role] position, and I'd like to apply. Since you work there, would you be comfortable referring me?

For context, my background is in [Your experience]. You can see my work at [Your website], and I've attached my resume.

Here's the job posting: [Job link]

No pressure at all if the timing isn't right. Either way, I'd really appreciate any advice about the team.

Best regards,
[Your name]`,
    },
    {
        name: 'Declining an offer',
        when: 'Saying no politely while keeping the door open',
        subject: 'Re: Offer for [Role]',
        body: `Hi [Recipient],

Thank you for the offer for the [Role] position, and for the time you and the team spent with me during the process.

After careful thought, I've decided to accept another opportunity that is a closer match for my current goals. It wasn't an easy decision, and I have a lot of respect for what you're building at [Company].

I hope we can stay in touch.

Best regards,
[Your name]`,
    },
    {
        name: 'Replying to a project inquiry',
        when: 'Someone asked you to do a project for them',
        subject: 'Re: [Project name]',
        body: `Hi [Recipient],

Thanks for getting in touch about [Project name]. From your message, it sounds like you need [What they need].

To give you an accurate estimate, could you share:
• What you need in the first version
• Your target timeline and launch date
• Any existing designs, files or tools I'd be working with
• Your budget range

Once I have these, I'll send a short proposal covering scope, timeline and cost. You can see similar work at [Your website].

Best regards,
[Your name]`,
    },
    {
        name: 'Requesting a meeting',
        when: 'Setting up a short call with anyone',
        subject: '20-minute call about [Topic]?',
        body: `Hi [Recipient],

I'd like to set up a short call to discuss [Topic]. It should take about 20 minutes.

I'm free at these times:
• [First day] at [First time] ([Time zone])
• [Second day] at [Second time] ([Time zone])

If neither works for you, please suggest a time that does.

Best regards,
[Your name]`,
    },
];

const FIELDS: { key: string; l: string; c?: string[] }[] = SETTINGS[EMAIL_TOOL].f;
const PLACEHOLDER = /\[([^\]]+)\]/g;

const labelsIn = (text: string) =>
    new Set([...text.matchAll(PLACEHOLDER)].map((match) => match[1] ?? ''));

export type EmailPart = { text: string; kind: 'text' | 'filled' | 'missing' };

export function fillEmail(saved: Record<string, string | number | boolean>) {
    const template =
        EMAIL_TEMPLATES.find((one) => one.name === saved.template) ??
        (EMAIL_TEMPLATES[0] as EmailTemplate);
    const used = labelsIn(`${template.subject}\n${template.body}`);
    const fields = FIELDS.filter((field) => used.has(field.l));
    const values = new Map(fields.map((field) => [field.l, String(saved[field.key] ?? '').trim()]));
    const parts = (text: string): EmailPart[] =>
        text.split(/(\[[^\]]+\])/).flatMap((part): EmailPart[] => {
            if (!part) return [];
            const label = /^\[(.+)\]$/.exec(part)?.[1];
            if (label === undefined) return [{ text: part, kind: 'text' }];
            const value = values.get(label);
            return [value ? { text: value, kind: 'filled' } : { text: label, kind: 'missing' }];
        });
    const written = (text: string) =>
        text.replace(PLACEHOLDER, (mark, label: string) => values.get(label) || mark);
    return {
        template,
        fields: fields.map((field) => field.key),
        missing: fields.filter((field) => !values.get(field.l)).map((field) => field.l),
        subject: written(template.subject),
        body: written(template.body),
        subjectParts: parts(template.subject),
        bodyLines: template.body.split('\n').map(parts),
    };
}

console.assert(
    FIELDS.find((field) => field.key === 'template')?.c?.join('|') ===
        EMAIL_TEMPLATES.map((one) => one.name).join('|') &&
        EMAIL_TEMPLATES.every((one) =>
            [...labelsIn(one.subject + one.body)].every((label) =>
                FIELDS.some((field) => field.l === label),
            ),
        ),
    'every email template is offered, and each of its blanks has a field',
);
console.assert(
    fillEmail({ role: ' $& [Company] ' }).subject === 'Application: $& [Company] at [Company]' &&
        fillEmail({ role: 'Cook', company: 'Acme' }).subject === 'Application: Cook at Acme',
    'typed text goes in as written, and empty blanks stay marked',
);
