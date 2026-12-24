import { EMAIL_TOOL, EMAIL_TEMPLATES } from '@/lib/email-templates';
import { COLORS, fieldOf, labelOf, type WordSetting } from '@/lib/settings-from-words';
import { FONTS, SIGNATURE_TOOL, TEMPLATES } from '@/lib/signature/config';

type Values = Record<string, string | number | boolean | undefined>;

const TONES: Record<string, string> = { ...COLORS, teal: '#0f766e', navy: '#1e3a8a' };
const EMAIL = /[^\s@,;:<>()"']+@[^\s@,;<>()"']+\.[a-z]{2,}/i;
const LINK =
    /(?:https?:\/\/)?(?<![\w@.-])(?:[a-z\d-]+\.)+[a-z]{2,}(?:[/?#][^\s"'<>,;]*)?(?![\w@-])/gi;
const PHONE = /(?<![\w./-])\+?\(?\d[\d\s().-]{5,}\d(?![\w/])/g;
const WORD = "\\p{Lu}[\\p{L}\\p{M}'’.&-]*";
const NAME = `(${WORD}(?:[ \\t]+${WORD}){0,3})`;
const STOPS = '(?=\\s*(?:[,;\\n]|\\.(?:\\s|$)|$|\\b(?:with|using|in|and|who|to|for)\\b))';
const JOB = new RegExp(
    "^\\s*(?:[,(–—-]|who is|who['’]s|is|as)\\s*(?:(?:I am|I['’]m|i am|i['’]m|is|as)\\s+)?(?:(?:the|an?)\\s+)?([^,;@\\n()]+?)(?:(?:\\s+(?:at|for|from)\\s+|\\s*,\\s*(?=\\p{Lu}))([^,;@\\n()]+?))?(?=\\s*(?:[,;\\n()]|\\.(?:\\s|$)|$|\\b(?:with|using|in)\\b|\\band\\s+(?:my|phone|email|mobile|website|use|make|a)\\b))",
    'u',
);
const MAIL_APP = /^(?:gmail|outlook|apple|yahoo|google|my|our|the)\b/i;

const SOCIAL_HOSTS: [string, RegExp][] = [
    ['linkedin', /(?:^|\.)linkedin\.com\//i],
    ['github', /(?:^|\.)github\.com\//i],
    ['x', /(?:^|\.)(?:x|twitter)\.com\//i],
    ['facebook', /(?:^|\.)facebook\.com\//i],
    ['instagram', /(?:^|\.)instagram\.com\//i],
    ['youtube', /(?:^|\.)youtube\.com\//i],
    ['whatsapp', /(?:^|\.)wa\.me\//i],
];

const tidy = (text: string | undefined) => text?.trim().replace(/[.,;:!?]+$/, '') || undefined;
const capital = (text: string | undefined) =>
    text && text.charAt(0).toLocaleUpperCase('en') + text.slice(1);
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const without = (ask: string, parts: (string | undefined)[]) =>
    parts.reduce<string>((text, part) => (part ? text.replace(part, ' ') : text), ask);

function labelled(ask: string, labels: Record<string, string>) {
    const any = Object.values(labels).join('|');
    return Object.fromEntries(
        Object.entries(labels).flatMap(([key, words]) => {
            const stop = ['address', 'slogan'].includes(key) ? `,\\s*(?:${any})\\b` : ',';
            const found = ask.match(
                new RegExp(
                    `(?:^|[,;:\\n]|\\band\\b)[ \\t]*(?:my[ \\t]+)?(?:${words})[ \\t]*(?::|=|\\bis\\b)[ \\t]*(.+?)(?=[ \\t]*(?:\\n|;|$|${stop}))`,
                    'iu',
                ),
            );
            const value = tidy(found?.[1]);
            return value ? [[key, value]] : [];
        }),
    ) as Record<string, string | undefined>;
}

const SIGNATURE_LABELS: Record<string, string> = {
    name: '(?:full )?name',
    title: '(?:job )?title|role|position',
    dept: 'department|dept',
    company: 'company|organi[sz]ation|employer',
    slogan: 'slogan|tagline|motto',
    office: 'office(?: phone)?|landline',
    mobile: 'mobile(?: phone)?|cell(?: phone)?|phone(?: number)?|tel(?:ephone)?',
    address: 'address',
};

const isTitle = (text: string) =>
    !/[@/:\d]/.test(text) &&
    text.split(/\s+/).length <= 6 &&
    !/\b(?:theme|template|style|font|colou?r|accent|icons?|photo|signature)\b/i.test(text) &&
    !/^(?:with|in|using|and|my|phone|mobile|email|website|template|no|she|he|they)\b/i.test(text);

function nameIn(ask: string) {
    const said = [
        ...ask.matchAll(
            new RegExp(
                `(?<!\\p{L})(?:(?:for|named|called|name is|i am|i['’]m|I am|I['’]m)[ \\t]+|(?:signature|email|details)[ \\t]*:[ \\t]*)${NAME}`,
                'gu',
            ),
        ),
    ].find((match) => !MAIL_APP.test(match[1] ?? ''));
    if (said) return tidy(said[1]);
    const lower = ask.match(
        /\b(?:for|named|called|name is|i am|i['’]m)\s+(\p{L}+(?:\s+\p{L}+){1,2}),/u,
    )?.[1];
    return lower && !/\b(?:a|an|the|my|our|me|gmail|outlook|email|work)\b/i.test(lower)
        ? lower.split(/\s+/).map(capital).join(' ')
        : undefined;
}

function signatureValues(ask: string): Values {
    const email = tidy(ask.match(EMAIL)?.[0]);
    const links = (without(ask, [email]).match(LINK) ?? []).map((link) => tidy(link) ?? link);
    const bare = (link: string) => link.replace(/^https?:\/\//i, '');
    const socials = Object.fromEntries(
        SOCIAL_HOSTS.map(([key, host]) => [key, links.find((link) => host.test(bare(link)))]),
    );
    const photo = links.find((link) => /\.(?:png|jpe?g|webp|gif)(?:\?|$)/i.test(link));
    const web = links.find((link) => link !== photo && !Object.values(socials).includes(link));
    const rest = without(ask, [email, ...links]);
    const own = labelled(rest, SIGNATURE_LABELS);
    const phones = [...rest.matchAll(PHONE)].map((match) => ({
        number: match[0].trim(),
        office: /\b(?:office|work|landline|desk)(?: phone| number)?\W*$/i.test(
            rest.slice(0, match.index),
        ),
    }));
    const name = own.name ?? nameIn(rest);
    const [first, ...last] = name?.split(/\s+/) ?? [];
    const after = name
        ? rest.slice(rest.toLowerCase().indexOf(name.toLowerCase()) + name.length)
        : rest;
    const job = after.match(JOB);
    const title = own.title ?? (job?.[1] && isTitle(job[1]) ? job[1] : undefined);
    const company =
        own.company ??
        (title && job?.[2] && isTitle(job[2]) ? job[2] : undefined) ??
        after.match(new RegExp(`(?<!\\p{L})(?:at|from)\\s+${NAME}${STOPS}`, 'u'))?.[1];
    const style = Object.values(TEMPLATES)
        .map((template) => template.name)
        .sort((a, b) => b.length - a.length)
        .find((template) =>
            new RegExp(
                `(?<!\\p{L})${escape(template)}\\s+(?:email\\s+)?(?:template|style|layout|design|signature)\\b|\\b(?:template|style|layout|design)\\s*(?::|called|named|is)?\\s*["“]?${escape(template)}(?!\\p{L})`,
                'iu',
            ).test(rest),
        );
    const tone = rest.match(
        new RegExp(
            `(?<![\\p{L}\\d#])(#[\\da-f]{6}|${Object.keys(TONES).join('|')})(?![\\p{L}\\d])`,
            'iu',
        ),
    )?.[1];
    const colored =
        tone &&
        (tone.startsWith('#') ||
            new RegExp(
                `\\b(?:in|with|using)\\s+(?:an?\\s+)?${tone}(?!\\p{L})|(?<!\\p{L})${tone}\\s+(?:email\\s+)?(?:signature|theme|colou?r|accent|template|style)|\\b(?:colou?r|accent|theme)\\s*(?::|is|=)?\\s*${tone}(?!\\p{L})`,
                'iu',
            ).test(rest));
    return {
        first,
        last: last.join(' ') || undefined,
        title: capital(tidy(title)),
        company: tidy(company),
        dept: own.dept,
        pronouns: rest.match(/\b(?:she|he|they)\/(?:her|him|them)(?:\/\w+)?\b/i)?.[0],
        slogan: own.slogan,
        address: own.address,
        office: own.office ?? phones.find((phone) => phone.office)?.number,
        mobile: own.mobile ?? phones.find((phone) => !phone.office)?.number,
        email,
        web,
        photo,
        ...socials,
        template: style,
        color: colored ? (TONES[tone.toLowerCase()] ?? tone.toLowerCase()) : undefined,
        font: Object.values(FONTS).find((font) =>
            new RegExp(`(?<!\\p{L})${font.name}(?!\\p{L})`, 'iu').test(rest),
        )?.name,
        showIcons: /\b(?:without|no)\s+(?:contact\s+)?icons\b/i.test(rest) ? false : undefined,
    };
}

const KINDS: [RegExp, string][] = [
    [/\bthank/i, 'Thank you after an interview'],
    [
        /\bdeclin|\bturn(?:ing)?\s+(?:it\s+|the\s+\w+\s+|an?\s+\w+\s+)?down|\breject|\bsay(?:ing)? no\b/i,
        'Declining an offer',
    ],
    [/\breferr?al|\brefer me\b/i, 'Asking for a referral'],
    [/\brecruiter/i, 'Replying to a recruiter'],
    [/\bfollow(?:ing)?[- ]?up/i, 'Following up on an application'],
    [/\bmeeting|\bmeet\b|\b(?:a|short|quick|phone)\s+call\b/i, 'Requesting a meeting'],
    [/\bproject|\bclient|\b[ie]nquir/i, 'Replying to a project inquiry'],
    [/\bappl(?:y|ying|ication)|\bjob\b|\bhiring manager|\bcold email/i, 'Applying for a role'],
];

const EMAIL_LABELS: Record<string, string> = {
    recipient: 'recipient',
    'your-name': 'your name|name',
    company: 'company',
    role: 'role|position|job title',
    experience: 'your experience|experience|background',
    'result-1': 'first result',
    'result-2': 'second result',
    'application-date': 'application date',
    interest: 'what interests (?:you|me)',
    discussed: 'topic (?:you|we) discussed',
    challenge: 'challenge(?: they mentioned)?',
    similar: 'similar work(?: you did| i did)?',
    project: 'project(?: name)?',
    need: 'what they need|need',
    topic: 'topic',
    'first-day': 'first day',
    'first-time': 'first time',
    'second-day': 'second day',
    'second-time': 'second time',
    zone: 'time ?zone',
};

function templateValues(ask: string): Values {
    const link = tidy(ask.match(LINK)?.[0]);
    const rest = without(ask, [ask.match(EMAIL)?.[0], link]);
    const own = labelled(rest, EMAIL_LABELS);
    const template =
        EMAIL_TEMPLATES.find((one) => rest.toLowerCase().includes(one.name.toLowerCase()))?.name ??
        KINDS.find(([words]) => words.test(rest))?.[1];
    const applying = template === 'Applying for a role';
    const person = (words: string) =>
        rest.match(
            new RegExp(`(?<!\\p{L})(?:${words})[ \\t]+(?:the[ \\t]+recruiter[ \\t]+)?${NAME}`, 'u'),
        )?.[1];
    const role =
        rest.match(
            /\b(?:for|about|as|of|declin\w*|the)\s+(?:the|an?|their|his|her|your)?\s*((?:[\p{L}\d&/+-]+\s+){0,4}?[\p{L}\d&/+-]+)\s+(?:role|position|job|opening|vacancy|post)\b/iu,
        )?.[1] ??
        rest.match(
            /\b(?:apply\w*|application|interview|offer|referral)\s+(?:for|as)\s+(?:the|an?)\s+(.+?)(?=\s+(?:at|with|from|to)\b|[,.;\n]|$)/i,
        )?.[1];
    const topic = rest.match(
        /\b(?:about|to discuss|regarding|to talk about)\s+(.+?)(?=\s+(?:with|on|at|next|this)\b|[,.;\n]|$)/i,
    )?.[1];
    const company = own.company ?? person(applying ? 'at|to|from' : 'at|from');
    const recipient =
        own.recipient ??
        person(
            '[Tt]o|[Tt]hank|[Tt]hanking|[Aa]sk|[Aa]sking|[Ee]mail|[Ww]ith|[Dd]ear|[Rr]ecruiter|[Ii]nterviewer',
        );
    return {
        template,
        recipient: recipient === company ? undefined : recipient,
        'your-name':
            own['your-name'] ?? person("[Ff]rom me,|I am|I['’]m|my name is|[Ss]igned(?: by)?"),
        company,
        role: capital(
            tidy(own.role ?? (/^(?:an?|the|their)$/i.test(role ?? '') ? undefined : role)),
        ),
        topic: own.topic ?? (template === 'Requesting a meeting' ? tidy(topic) : undefined),
        project:
            own.project ??
            rest.match(/\bproject\s+(?:called|named)\s+["“]?([^,.;"”\n]+)/i)?.[1]?.trim(),
        ...(link ? { [template === 'Asking for a referral' ? 'job-link' : 'website']: link } : {}),
        ...Object.fromEntries(
            Object.entries(own).filter(
                ([key]) =>
                    !['recipient', 'your-name', 'company', 'role', 'topic', 'project'].includes(
                        key,
                    ),
            ),
        ),
    };
}

const READERS: Record<string, (ask: string) => Values> = {
    [SIGNATURE_TOOL]: signatureValues,
    [EMAIL_TOOL]: templateValues,
};

export const isEmailTool = (toolId: string) => toolId in READERS;

export const emailWords = (toolId: string, ask: string): WordSetting[] =>
    Object.entries(READERS[toolId]?.(ask) ?? {}).flatMap(([key, value]) =>
        value === undefined || value === ''
            ? []
            : [
                  {
                      key,
                      label: labelOf(toolId, key),
                      words: value === false ? 'without icons' : String(value),
                      value,
                      shown: value === false ? 'Off' : String(value),
                  },
              ],
    );

const PERSON: Record<string, { named: string[]; about: string[] }> = {
    [SIGNATURE_TOOL]: {
        named: ['first', 'last'],
        about: [
            ...['first', 'last', 'title', 'dept', 'company', 'companyUrl', 'pronouns', 'slogan'],
            ...['office', 'mobile', 'email', 'web', 'address', 'photo', 'ctaText', 'ctaUrl'],
            ...SOCIAL_HOSTS.map(([key]) => key),
        ],
    },
    [EMAIL_TOOL]: {
        named: ['recipient', 'company', 'role', 'topic', 'project'],
        about: [
            ...['recipient', 'company', 'role', 'topic', 'project', 'need', 'discussed'],
            ...['challenge', 'interest', 'application-date', 'job-link'],
        ],
    },
};

export function staleDetails(
    toolId: string,
    values: Record<string, unknown>,
    saved: Record<string, unknown> = {},
) {
    const { named, about } = PERSON[toolId] ?? { named: [], about: [] };
    const someoneElse = named.some(
        (key) => values[key] && saved[key] && values[key] !== saved[key],
    );
    return someoneElse ? about.filter((key) => saved[key] && !values[key]) : [];
}

const read = (toolId: string, ask: string) =>
    JSON.stringify(Object.fromEntries(emailWords(toolId, ask).map((row) => [row.key, row.value])));

console.assert(
    read(
        SIGNATURE_TOOL,
        'make an email signature for Ada Moreno, product designer at Northwind, ada@northwind.example, +1 555 0100, linkedin.com/in/ada in red',
    ) ===
        `{"first":"Ada","last":"Moreno","title":"Product designer","company":"Northwind","mobile":"+1 555 0100","email":"ada@northwind.example","linkedin":"linkedin.com/in/ada","color":"${TONES.red}"}`,
    'a signature request fills in the person’s details',
);
console.assert(
    read(SIGNATURE_TOOL, 'make a gmail signature') === '{}' &&
        read(SIGNATURE_TOOL, 'email signature for Gmail') === '{}' &&
        read(SIGNATURE_TOOL, 'email signature for Lee Green with the Banner template') ===
            '{"first":"Lee","last":"Green","template":"Banner"}' &&
        read(
            SIGNATURE_TOOL,
            'Email signature\nName: José Díaz\nTitle: Chef\nPhone: 020 7946 0958\nAddress: 1 High St, Leeds',
        ) ===
            '{"first":"José","last":"Díaz","title":"Chef","address":"1 High St, Leeds","mobile":"020 7946 0958"}',
    'a request without details fills nothing, and labelled lines fill their own fields',
);
console.assert(
    read(
        EMAIL_TOOL,
        'write a thank you email to Sam after an interview for the designer role at Northwind',
    ) ===
        '{"template":"Thank you after an interview","recipient":"Sam","company":"Northwind","role":"Designer"}' &&
        read(EMAIL_TOOL, 'email to Kim requesting a meeting about the budget') ===
            '{"template":"Requesting a meeting","recipient":"Kim","topic":"the budget"}' &&
        read(EMAIL_TOOL, 'decline a job offer') === '{"template":"Declining an offer"}',
    'an email request picks the email and fills its blanks',
);
console.assert(
    Object.keys(SIGNATURE_LABELS).every((key) => key === 'name' || fieldOf(SIGNATURE_TOOL, key)) &&
        Object.keys(EMAIL_LABELS).every((key) => fieldOf(EMAIL_TOOL, key)) &&
        Object.values(PERSON).length === 2 &&
        PERSON[SIGNATURE_TOOL]?.about.every((key) => fieldOf(SIGNATURE_TOOL, key)),
    'every detail read from a message has a field',
);
console.assert(
    staleDetails(SIGNATURE_TOOL, { first: 'Ben' }, { first: 'Ada', email: 'a@b.co' }).join() ===
        'email' && !staleDetails(SIGNATURE_TOOL, { color: 'red' }, { first: 'Ada' }).length,
    'a new person’s signature doesn’t keep the last person’s details',
);
