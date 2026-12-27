import { z } from 'zod';

import type { SettingField } from '@/lib/tool-settings';

export const RESUME_TOOL = 'resume-builder';

export const SECTION_IDS = [
    'summary',
    'work',
    'internships',
    'volunteering',
    'residency',
    'teaching',
    'education',
    'projects',
    'research',
    'talks',
    'certificates',
    'licenses',
    'awards',
    'grants',
    'skills',
    'achievements',
    'affiliations',
    'interests',
    'languages',
    'publications',
    'references',
] as const;

export type SectionId = (typeof SECTION_IDS)[number];

type Values = Record<string, string>;
export type Part = { id: string; v: Values };
export type Entry = Part & { roles?: Part[] };

export type Resume = {
    name: string;
    contact: Values;
    links: Part[];
    on: SectionId[];
    order: SectionId[];
    titles: Values;
    texts: Values;
    entries: Partial<Record<SectionId, Entry[]>>;
    onRequest: boolean;
};

const field = (
    key: string,
    l: string,
    ph: string,
    more: Partial<SettingField> = {},
): SettingField => ({ key, l, k: 'text', i: '', ph, max: 300, ...more });

const month = (key: string, l: string, ph: string) => field(key, l, ph, { fmt: 'month', max: 7 });
const points = (ph: string) => field('points', 'Points', ph, { k: 'multiline', max: 6000 });
const link = field('link', 'Link', 'example.com', { fmt: 'web' });

export const YES = 'yes';
export const LEVELS: [string, number][] = [
    ['Don’t show', 0],
    ['Native or bilingual', 1],
    ['Full professional (C2)', 0.95],
    ['Professional working (C1)', 0.85],
    ['Upper intermediate (B2)', 0.7],
    ['Intermediate (B1)', 0.55],
    ['Elementary (A2)', 0.35],
    ['Beginner (A1)', 0.2],
];
export const LINK_KINDS = ['LinkedIn', 'GitHub', 'Website', 'ORCID', 'Other'];
export const MOST_LINKS = 6;
export const MOST_ENTRIES = 60;

export const CONTACT_FIELDS: SettingField[] = [
    field('name', 'Full name', 'Alex Morgan', { req: 1 }),
    field('headline', 'Headline', 'Product designer'),
    field('email', 'Email', 'name@example.com', { fmt: 'email' }),
    field('phone', 'Phone', '+1 555 0100', { fmt: 'phone' }),
    field('location', 'Location', 'Lisbon, Portugal'),
];

export const ROLE_FIELDS: SettingField[] = [
    field('title', 'Job title', 'Senior designer'),
    field('place', 'Location', 'If it differs'),
    month('start', 'Start', '2022-03'),
    month('end', 'End', '2024-06'),
    field('now', 'I still do this', '', { k: 'switch' }),
    points(
        'Led the redesign of the checkout\nCut support tickets by 30%\n- a dash makes a smaller point',
    ),
];

type SectionInfo = {
    title: string;
    kind: 'text' | 'jobs' | 'items';
    one: string;
    fields: SettingField[];
    main: string;
};

const jobs = (title: string, one: string, org: string, ph: string): SectionInfo => ({
    title,
    kind: 'jobs',
    one,
    main: 'org',
    fields: [field('org', org, ph), field('place', 'Location', 'Remote'), link],
});

const work = (title: string, one: string): SectionInfo => ({
    title,
    kind: 'items',
    one,
    main: 'title',
    fields: [
        field('title', 'Name', 'City bike map'),
        field('sub', 'Subtitle', 'Lead developer'),
        link,
        month('start', 'Date', '2025-04'),
        points('What you did\nWhat came of it'),
    ],
});

const given = (title: string, one: string, ph: string): SectionInfo => ({
    title,
    kind: 'items',
    one,
    main: 'title',
    fields: [
        field('title', 'Name', ph),
        field('sub', 'Issued by', 'Name of the issuer'),
        month('start', 'Date', '2025-04'),
        month('end', 'Expires', '2028-04'),
        field('code', 'ID', 'ABC-1234'),
    ],
});

const lines = (title: string, ph: string): SectionInfo => ({
    title,
    kind: 'text',
    one: '',
    main: '',
    fields: [field('text', title, ph, { k: 'multiline', max: 6000 })],
});

export const SECTIONS: Record<SectionId, SectionInfo> = {
    summary: lines(
        'Summary',
        'Two or three sentences about what you do best.\n\nAn empty line starts a new paragraph.',
    ),
    work: jobs('Work Experience', 'employer', 'Employer', 'Acme Studio'),
    internships: jobs('Internships', 'internship', 'Company', 'Acme Studio'),
    volunteering: jobs('Volunteering', 'organization', 'Organization', 'Local food bank'),
    residency: jobs('Residency & Fellowship', 'program', 'Hospital or program', 'City Hospital'),
    teaching: jobs('Teaching Experience', 'school', 'School', 'State University'),
    education: {
        title: 'Education',
        kind: 'items',
        one: 'school',
        main: 'title',
        fields: [
            field('title', 'Degree', 'BSc'),
            field('sub', 'Field of study', 'Computer Science'),
            field('org', 'School', 'State University'),
            field('place', 'Location', 'Lisbon, Portugal'),
            month('start', 'Start', '2018-09'),
            month('end', 'End', '2022-06'),
            field('now', 'I still study here', '', { k: 'switch' }),
            field('expected', 'End date is expected', '', { k: 'switch' }),
            field('grade', 'Grade', '3.8 of 4.0'),
            field('advisor', 'Advisor', 'Name of your advisor'),
            field('thesis', 'Thesis', 'Title of your thesis'),
            points('Courses, honors or clubs'),
        ],
    },
    projects: work('Projects', 'project'),
    research: work('Research', 'research project'),
    talks: work('Talks & Conferences', 'talk'),
    certificates: given('Certificates', 'certificate', 'Project Management Certificate'),
    licenses: given('Licenses & Registration', 'license', 'Registered Nurse'),
    awards: given('Awards', 'award', 'Employee of the Year'),
    grants: {
        title: 'Grants & Funding',
        kind: 'items',
        one: 'grant',
        main: 'title',
        fields: [
            field('title', 'Name', 'Early career grant'),
            field('sub', 'Funder', 'National Science Fund'),
            field('place', 'Amount', '$25,000'),
            month('start', 'Year', '2025'),
        ],
    },
    skills: {
        title: 'Skills',
        kind: 'items',
        one: 'skill group',
        main: 'list',
        fields: [
            field('title', 'Group', 'Tools'),
            field('list', 'Skills', 'Figma, HTML, CSS', { max: 1000 }),
            points('Proof, such as where you used them'),
        ],
    },
    achievements: {
        title: 'Key Achievements',
        kind: 'items',
        one: 'achievement',
        main: 'title',
        fields: [field('title', 'Title', 'Grew sales by 40%'), points('How you did it')],
    },
    affiliations: lines('Affiliations', 'One on each line'),
    interests: lines('Interests', 'One on each line'),
    languages: {
        title: 'Languages',
        kind: 'items',
        one: 'language',
        main: 'title',
        fields: [
            field('title', 'Language', 'Portuguese'),
            field('level', 'Level', '', { k: 'choice', c: LEVELS.map(([name]) => name) }),
        ],
    },
    publications: {
        title: 'Publications',
        kind: 'items',
        one: 'publication',
        main: 'title',
        fields: [
            field('title', 'Title', 'Title of the paper'),
            field('authors', 'Authors', 'Morgan A, Silva R', { max: 1000 }),
            field('sub', 'Journal or venue', 'Journal of Examples'),
            month('start', 'Year', '2025'),
            field('link', 'Link or DOI', '10.1000/example'),
        ],
    },
    references: {
        title: 'References',
        kind: 'items',
        one: 'reference',
        main: 'title',
        fields: [
            field('title', 'Name', 'Sam Rivera'),
            field('sub', 'Role', 'Design director, Acme Studio'),
            field('code', 'Contact', 'sam@example.com'),
        ],
    },
};

const text = z
    .union([
        z.string(),
        z.number().transform(String),
        z.boolean().transform((isOn) => (isOn ? YES : '')),
    ])
    .catch('');
const values = z.record(z.string(), text).catch({});
const part = z.object({
    id: z.string().min(1),
    v: values,
});
const entry = part.extend({ roles: z.array(part).optional().catch(undefined) });
const listOf = <Item extends z.ZodType>(item: Item) =>
    z
        .array(z.unknown())
        .catch([])
        .transform((all) =>
            all.flatMap((one) => {
                const read = item.safeParse(one);
                return read.success ? [read.data] : [];
            }),
        );

const START_ON: SectionId[] = ['work', 'education', 'skills'];

const SHAPE = z.object({
    name: text,
    contact: values,
    links: listOf(part),
    on: z
        .array(z.unknown())
        .catch(START_ON)
        .transform((all) => SECTION_IDS.filter((id) => all.includes(id))),
    order: listOf(z.enum(SECTION_IDS)).transform((all) => [...new Set(all)]),
    titles: values,
    texts: values,
    entries: z.partialRecord(z.enum(SECTION_IDS), listOf(entry)).catch({}),
    onRequest: z.boolean().catch(false),
});

const named = (all: unknown, prefix: string): unknown =>
    Array.isArray(all)
        ? all.map((one: unknown, at) => {
              if (!one || typeof one !== 'object') return one;
              const id = `${prefix}-${at}`;
              return 'roles' in one ? { id, ...one, roles: named(one.roles, id) } : { id, ...one };
          })
        : all;

function completed(found: unknown) {
    if (!found || typeof found !== 'object') return found;
    const { links, texts, entries } = found as {
        links?: unknown;
        texts?: object;
        entries?: object;
    };
    return {
        on: [...START_ON, ...Object.keys(texts ?? {}), ...Object.keys(entries ?? {})],
        ...found,
        links: named(links, 'link'),
        entries: Object.fromEntries(
            Object.entries(entries ?? {}).map(([id, all]) => [id, named(all, id)]),
        ),
    };
}

export function readResume(saved: unknown): Resume {
    let found: unknown = saved;
    if (typeof saved === 'string')
        try {
            found = JSON.parse(saved || '{}');
        } catch {
            found = {};
        }
    const read = SHAPE.safeParse(completed(found));
    return read.success ? read.data : SHAPE.parse({});
}

export const newPart = (): Part => ({ id: crypto.randomUUID().slice(0, 8), v: {} });
export const newEntry = (section: SectionId): Entry => ({
    ...newPart(),
    ...(SECTIONS[section].kind === 'jobs' ? { roles: [newPart()] } : {}),
});

export const titleOf = (resume: Resume, id: SectionId) =>
    resume.titles[id]?.trim() || SECTIONS[id].title;

const isFilled = (one: Part) =>
    Object.entries(one.v).some(([key, value]) => value.trim() && !['now', 'level'].includes(key));

export const entriesOf = (resume: Resume, id: SectionId) =>
    (resume.entries[id] ?? []).filter((one) => isFilled(one) || (one.roles ?? []).some(isFilled));

export const hasContent = (resume: Resume, id: SectionId) =>
    SECTIONS[id].kind === 'text'
        ? Boolean(resume.texts[id]?.trim())
        : (id === 'references' && resume.onRequest) || entriesOf(resume, id).length > 0;

export const isStarted = (resume: Resume) =>
    Object.values(resume.contact).some((value) => value.trim()) ||
    resume.links.some(isFilled) ||
    SECTION_IDS.some((id) => hasContent(resume, id));

export function orderOf(resume: Resume, byTemplate: SectionId[]) {
    const first = resume.order.length ? resume.order : byTemplate;
    return [...first, ...SECTION_IDS.filter((id) => !first.includes(id))];
}

export type Point = { text: string; sub: boolean };

const MARK = /^(\s*)(?:[-–—•*▪◦‣·]\s+)?(.*)$/u;

export function pointsOf(typed = ''): Point[] {
    const rows = typed.split('\n').filter((row) => row.trim());
    const isDashed = (row: string) => /^\s*[-–—*▪◦‣]\s/u.test(row);
    const allDashed = isDashed(rows[0] ?? '');
    return rows
        .map((row, at) => {
            const [, indent = '', words = ''] = MARK.exec(row) ?? [];
            return {
                text: words.trim(),
                sub: at > 0 && (indent.length > 0 || (!allDashed && isDashed(row))),
            };
        })
        .filter((one) => one.text);
}

export const DATE_LOOKS = ['Mar 2024', 'March 2024', '03/2024', '2024'];
const DATE = /^(\d{4})(?:-(\d{2}))?$/;

export function dateText(value = '', look = DATE_LOOKS[0]) {
    const [, year, at] = DATE.exec(value.trim()) ?? [];
    if (!year) return '';
    if (!at || look === '2024') return year;
    if (look === '03/2024') return `${at}/${year}`;
    const name = new Date(Date.UTC(2024, Number(at) - 1, 1)).toLocaleDateString('en-US', {
        month: look === 'March 2024' ? 'long' : 'short',
        timeZone: 'UTC',
    });
    return `${name} ${year}`;
}

export function rangeText(v: Values, look?: string) {
    const start = dateText(v.start, look);
    const end = v.now === YES ? 'Present' : dateText(v.end, look);
    const closing = end && v.expected === YES && v.now !== YES ? `Expected ${end}` : end;
    return [...new Set([start, closing].filter(Boolean))].join(' – ');
}

export type Row = { title: string; place: string; dates: string; notes: string[]; points: Point[] };
export type Group = { org: string; place: string; link: string; rows: Row[] };

export function groupsOf(resume: Resume, id: SectionId, look?: string): Group[] {
    return entriesOf(resume, id).map(({ v, roles }) => {
        const of = (key: string) => v[key]?.trim() ?? '';
        if (roles)
            return {
                org: of('org'),
                place: of('place'),
                link: of('link'),
                rows: roles
                    .filter((role) => isFilled(role))
                    .map((role) => ({
                        title: role.v.title?.trim() ?? '',
                        place: role.v.place?.trim() ?? '',
                        dates: rangeText(role.v, look),
                        notes: [],
                        points: pointsOf(role.v.points),
                    })),
            };
        const isGiven = ['certificates', 'licenses', 'awards'].includes(id);
        const expires = isGiven ? dateText(v.end, look) : '';
        const isSchool = id === 'education';
        return {
            org: isSchool ? of('org') : of('sub'),
            place: of('place'),
            link: of('link'),
            rows: [
                {
                    title: isSchool
                        ? [of('title'), of('sub')].filter(Boolean).join(', ')
                        : of('title'),
                    place: '',
                    dates: isGiven ? dateText(v.start, look) : rangeText(v, look),
                    notes: [
                        of('grade') && `Grade: ${of('grade')}`,
                        of('advisor') && `Advisor: ${of('advisor')}`,
                        of('thesis') && `Thesis: ${of('thesis')}`,
                        of('code') && (id === 'references' ? of('code') : `ID: ${of('code')}`),
                        expires && `Expires ${expires}`,
                    ].filter(Boolean),
                    points: pointsOf(v.points),
                },
            ],
        };
    });
}

export const skillsOf = (list = '') =>
    list
        .split(/[,;\n]/)
        .map((one) => one.trim())
        .filter(Boolean);

export const levelOf = (v: Values) => {
    const [name = '', share = 0] = LEVELS.find(([one]) => one === v.level) ?? [];
    return share ? { name, share } : undefined;
};

export const linesOf = (typed = '') => pointsOf(typed).map((one) => one.text);

export const paragraphsOf = (typed = '') =>
    typed
        .split(/\n\s*\n/)
        .map((one) => one.replace(/\s+/g, ' ').trim())
        .filter(Boolean);

export const hrefOf = (address: string) => {
    const typed = address.trim();
    if (!typed) return '';
    if (/^10\.\d{4,}\//.test(typed)) return `https://doi.org/${typed}`;
    const full = /^https?:\/\//i.test(typed) ? typed : `https://${typed}`;
    return !/\s/.test(typed) && typed.includes('.') && URL.canParse(full) ? full : '';
};

export const shortLink = (address: string) =>
    address
        .trim()
        .replace(/^https?:\/\/(www\.)?/i, '')
        .replace(/\/$/, '');

export type ContactItem = { kind: string; text: string; href: string };

export function contactOf({ contact, links }: Resume): ContactItem[] {
    const of = (key: string) => contact[key]?.trim() ?? '';
    return [
        { kind: 'email', text: of('email'), href: of('email') && `mailto:${of('email')}` },
        {
            kind: 'phone',
            text: of('phone'),
            href: of('phone') && `tel:${of('phone').replace(/[^\d+]/g, '')}`,
        },
        { kind: 'location', text: of('location'), href: '' },
        ...links.map(({ v }) => ({
            kind: v.kind ?? 'LinkedIn',
            text: shortLink(v.url ?? ''),
            href: hrefOf(v.url ?? ''),
        })),
    ].filter((one) => one.text);
}

export type Check = {
    level: 'Error' | 'Warning' | 'Tip';
    section: SectionId | 'contact';
    text: string;
    values?: Values;
    fix: string;
};

const NEEDED = [
    ['name', 'Error', 'Add your name', 'The file needs it at the top.'],
    ['email', 'Warning', 'Add your email', 'Employers use it to reply.'],
    ['phone', 'Warning', 'Add your phone number', 'Many recruiters call first.'],
] as const;

const isBackwards = ({ start = '', end = '', now }: Values) =>
    now !== YES &&
    DATE.test(start) &&
    DATE.test(end) &&
    end.slice(0, start.length) < start.slice(0, end.length);

export function checksOf(resume: Resume): Check[] {
    const found: Check[] = NEEDED.filter(([key]) => !resume.contact[key]?.trim()).map(
        ([, level, words, fix]) => ({ level, section: 'contact', text: words, fix }),
    );
    for (const id of SECTION_IDS.filter((one) => resume.on.includes(one))) {
        const a = titleOf(resume, id);
        if (!hasContent(resume, id)) {
            found.push({
                level: 'Warning',
                section: id,
                text: '“{{a}}” is empty',
                values: { a },
                fix: 'It is left out of the file. Fill it in or remove the section.',
            });
            continue;
        }
        const all = entriesOf(resume, id);
        if (all.flatMap((one) => [one, ...(one.roles ?? [])]).some(({ v }) => isBackwards(v)))
            found.push({
                level: 'Warning',
                section: id,
                text: 'A date in “{{a}}” ends before it starts',
                values: { a },
                fix: 'Check the start and end.',
            });
        if (
            SECTIONS[id].kind !== 'text' &&
            all.some(
                ({ v, roles }) =>
                    !v[SECTIONS[id].main]?.trim() ||
                    roles?.some((role) => isFilled(role) && !role.v.title?.trim()),
            )
        )
            found.push({
                level: 'Tip',
                section: id,
                text: 'An item in “{{a}}” has no name or title',
                values: { a },
                fix: 'Readers scan names and titles first.',
            });
    }
    const rank = { Error: 0, Warning: 1, Tip: 2 };
    return found.sort((a, b) => rank[a.level] - rank[b.level]);
}

const joined = (parts: string[], by = ' · ') => parts.filter(Boolean).join(by);

export function sectionText(resume: Resume, id: SectionId, look?: string): string[] {
    if (id === 'summary') return paragraphsOf(resume.texts.summary);
    if (SECTIONS[id].kind === 'text') return linesOf(resume.texts[id]).map((one) => `• ${one}`);
    if (id === 'references' && resume.onRequest) return ['Available on request'];
    if (id === 'skills')
        return entriesOf(resume, id).flatMap(({ v }) => [
            joined([v.title?.trim() ?? '', skillsOf(v.list).join(', ')], ': '),
            ...pointsOf(v.points).map((one) => `• ${one.text}`),
        ]);
    if (id === 'languages')
        return entriesOf(resume, id).map(({ v }) =>
            joined([v.title ?? '', levelOf(v)?.name ?? ''], ' – '),
        );
    if (id === 'publications')
        return entriesOf(resume, id).map(({ v }) => citationOf(v, look).join(' '));
    return groupsOf(resume, id, look).flatMap((group, at) => [
        ...(at ? [''] : []),
        ...group.rows.flatMap((row, index) => [
            joined([row.title, index ? '' : group.org, row.place || (index ? '' : group.place)]),
            ...[row.dates, ...row.notes].filter(Boolean),
            ...row.points.map((one) => `${one.sub ? '  – ' : '• '}${one.text}`),
        ]),
        ...(group.rows.length ? [] : [joined([group.org, group.place])]),
        ...(group.link ? [shortLink(group.link)] : []),
    ]);
}

export function citationOf(v: Values, look?: string) {
    const ended = (words = '') => (words.trim() ? `${words.trim().replace(/\.$/, '')}.` : '');
    const year = dateText(v.start, look);
    return [
        ended(v.authors),
        year && `(${year}).`,
        ended(v.title),
        ended(v.sub),
        shortLink(v.link ?? ''),
    ].filter(Boolean);
}

export function resumeText(resume: Resume, order: SectionId[], look?: string) {
    const { name = '', headline = '' } = resume.contact;
    const top = [
        name.trim(),
        headline.trim(),
        contactOf(resume)
            .map((one) => one.text)
            .join(' · '),
    ].filter(Boolean);
    const sections = order
        .filter((id) => resume.on.includes(id) && hasContent(resume, id))
        .map((id) =>
            [titleOf(resume, id).toUpperCase(), ...sectionText(resume, id, look)].join('\n'),
        );
    return [top.join('\n'), ...sections].filter(Boolean).join('\n\n');
}

console.assert(
    JSON.stringify(pointsOf('- a\n  - b\n- c').map((one) => one.sub)) === '[false,true,false]' &&
        JSON.stringify(pointsOf('a\n- b\nc').map((one) => one.sub)) === '[false,true,false]',
    'pasted bullets and typed dashes both keep their levels',
);
console.assert(
    rangeText({ start: '2022-03', now: YES }) === 'Mar 2022 – Present' &&
        rangeText({ start: '2018', end: '2022-06', expected: YES }, '03/2024') ===
            '2018 – Expected 06/2022',
    'dates read in the chosen form',
);
console.assert(
    readResume('{"on":["work","x"],"entries":{"work":[1,{"id":"a","v":{"org":"A"}}]}}').entries.work
        ?.length === 1 && readResume('[').on.length === 3,
    'a damaged resume keeps what can be read',
);
{
    const sent = { entries: { projects: [{ v: { title: 'Map', now: true, start: 2024 } }] } };
    const read = readResume(sent);
    console.assert(
        read.on.includes('projects') &&
            read.entries.projects?.[0]?.id === 'projects-0' &&
            read.entries.projects[0].v.now === YES &&
            read.entries.projects[0].v.start === '2024',
        'a resume sent without ids or a section list is complete, the same way every time',
    );
}
console.assert(
    isBackwards({ start: '2024-05', end: '2024-02' }) &&
        !isBackwards({ start: '2024-05', end: '2024' }),
    'an end before the start is noticed',
);
