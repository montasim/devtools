import {
    AwardIcon,
    Briefcase01Icon,
    CallIcon,
    File01Icon,
    Github01Icon,
    Globe02Icon,
    Link01Icon,
    Linkedin01Icon,
    Location01Icon,
    Mail01Icon,
    Mortarboard01Icon,
    StarIcon,
    UserIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import { contrastRatio, nearestPassing } from '@/lib/contrast';
import type { Look } from '@/lib/resume/look';
import {
    citationOf,
    contactOf,
    entriesOf,
    groupsOf,
    hasContent,
    hrefOf,
    levelOf,
    linesOf,
    orderOf,
    paragraphsOf,
    pointsOf,
    SECTIONS,
    shortLink,
    skillsOf,
    titleOf,
    type Group,
    type Point,
    type Resume,
    type Row,
    type SectionId,
} from '@/lib/resume/model';
import { templateOf, type Template } from '@/lib/resume/templates';

export type Block = { html: string; next?: boolean; kind: string };
export type Sheet = {
    name: string;
    classes: string;
    vars: string;
    size: { width: number; height: number };
    head: string;
    headInMain: boolean;
    main: Block[];
    side?: Block[];
};

const SIZES = {
    A4: { width: 794, height: 1122.5 },
    'US Letter': { width: 816, height: 1056 },
};
const AIR = { Compact: 0.72, Normal: 1, Roomy: 1.3 };

const esc = (text: string) =>
    text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`).replace(/\u00ad/g, '');

const parts = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

const mixed = (hex: string, share: number, into = '#ffffff') => {
    const other = parts(into);
    return `#${parts(hex)
        .map((part, at) =>
            Math.round(part * share + (other[at] ?? 255) * (1 - share))
                .toString(16)
                .padStart(2, '0'),
        )
        .join('')}`;
};

const readable = (color: string, on: string, needs = 4.5) =>
    contrastRatio(color, on) >= needs ? color : (nearestPassing(color, on, needs) ?? '#000000');

const inkOn = (back: string) =>
    contrastRatio('#ffffff', back) >= 4.5 ? '#ffffff' : readable('#111111', back);

const smallCaps = (text: string) =>
    [...text.matchAll(/(\p{Ll}+)|([^\p{Ll}]+)/gu)]
        .map(([, low, rest]) =>
            low ? `<small>${esc(low.toUpperCase())}</small>` : esc(rest ?? ''),
        )
        .join('');

function picture(icon: IconSvgElement, color: string, size: number) {
    const shapes = icon
        .map(([tag, given]) => {
            const written = Object.entries(given)
                .filter(([key]) => key !== 'key')
                .map(
                    ([key, value]) =>
                        `${key.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)}="${String(value).replace('currentColor', color)}"`,
                );
            return `<${tag} ${written.join(' ')}/>`;
        })
        .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none">${shapes}</svg>`;
}

const CONTACT_ICONS: Record<string, IconSvgElement> = {
    email: Mail01Icon,
    phone: CallIcon,
    location: Location01Icon,
    LinkedIn: Linkedin01Icon,
    GitHub: Github01Icon,
    Website: Globe02Icon,
};
const SECTION_ICONS: Partial<Record<SectionId, IconSvgElement>> = {
    summary: UserIcon,
    work: Briefcase01Icon,
    internships: Briefcase01Icon,
    education: Mortarboard01Icon,
    awards: AwardIcon,
    achievements: AwardIcon,
    skills: StarIcon,
};

const linked = (text: string, href: string) =>
    href ? `<a tabindex="-1" href="${esc(href)}">${esc(text)}</a>` : esc(text);

const box = (name: string, html: string) => (html ? `<div class="${name}">${html}</div>` : '');

const pair = (name: string, left: string, right: string) =>
    left || right
        ? `<div class="pair ${name}"><div class="l">${left}</div>${right ? `<div class="r">${right}</div>` : ''}</div>`
        : '';

const list = (parts: string[], by = ' · ') => parts.filter(Boolean).join(by);

const pointBlocks = (points: Point[], mark: string): Block[] =>
    points.map(({ text, sub }) => ({
        kind: sub ? 'point sub' : 'point',
        html: `<span class="dot">${sub ? '–' : mark}</span><div class="txt" dir="auto">${esc(text)}</div>`,
    }));

function rowHead(group: Group, row: Row, entry: Template['entry'], shared: boolean) {
    const title = esc(row.title);
    const org = shared ? '' : esc(group.org);
    const place = esc(row.place || (shared ? '' : group.place));
    const dates = esc(row.dates);
    const bold = (html: string) => (html ? `<b>${html}</b>` : '');
    if (entry === 'line')
        return pair(
            'top',
            list([bold(title || org), title ? list([org, place], ', ') : place], ' — '),
            dates,
        );
    if (entry === 'stack')
        return box('top', bold(title || org)) + box('low', list([title ? org : '', place, dates]));
    if (entry === 'org' || entry === 'caps') {
        const shown = org && entry === 'caps' ? org.toUpperCase() : org;
        return shown
            ? pair('top', bold(shown), place) + pair('low', title ? `<i>${title}</i>` : '', dates)
            : pair('top', shared ? `<i>${title}</i>` : bold(title), list([place, dates]));
    }
    return title
        ? pair('top', bold(title), dates) + pair('low', org, place)
        : pair('top', bold(org), dates) + box('low', place);
}

function groupBlocks(group: Group, template: Template, mark: string): Block[] {
    const shared = group.rows.length > 1;
    const site = group.link ? box('low', linked(shortLink(group.link), hrefOf(group.link))) : '';
    const shown = template.entry === 'caps' ? group.org.toUpperCase() : group.org;
    const top: Block[] =
        shared || !group.rows.length
            ? [
                  {
                      kind: 'entry',
                      next: shared,
                      html: pair('top', `<b>${esc(shown)}</b>`, esc(group.place)) + site,
                  },
              ]
            : [];
    return [
        ...top,
        ...group.rows.flatMap((row, at): Block[] => {
            const points = pointBlocks(row.points, mark);
            return [
                {
                    kind: shared ? (at ? 'entry role' : 'entry role first') : 'entry',
                    next: points.length > 0,
                    html:
                        rowHead(group, row, template.entry, shared) +
                        (shared ? '' : site) +
                        box('low', list(row.notes.map(esc))),
                },
                ...points,
            ];
        }),
    ];
}

function skillBlocks(resume: Resume, template: Template, mark: string, isAside: boolean): Block[] {
    const groups = entriesOf(resume, 'skills');
    const look = isAside && template.skills === 'grid' ? 'lines' : template.skills;
    if (look === 'grid' && !groups.some(({ v }) => v.title?.trim() || v.points?.trim()))
        return [
            {
                kind: 'grid',
                html: groups
                    .flatMap(({ v }) => skillsOf(v.list))
                    .map((one) => `<div>${esc(one)}</div>`)
                    .join(''),
            },
        ];
    return groups.flatMap(({ v }): Block[] => {
        const title = v.title?.trim() ?? '';
        const skills = skillsOf(v.list);
        const points = pointBlocks(pointsOf(v.points), mark);
        const isChips = look === 'chips' || look === 'outline' || look === 'dark';
        const html = isChips
            ? box('low', title && `<b>${esc(title)}</b>`) +
              box(
                  `chips ${look}`,
                  skills.map((one) => `<span class="chip">${esc(one)}</span>`).join(' '),
              )
            : isAside
              ? box('top', title && `<b>${esc(title)}</b>`) + box('txt', esc(skills.join(', ')))
              : `<div class="txt" dir="auto">${title ? `<b>${esc(title)}${skills.length ? ':' : ''}</b> ` : ''}${esc(skills.join(', '))}</div>`;
        return [{ kind: 'skill', html, next: points.length > 0 }, ...points];
    });
}

function sectionBlocks(
    resume: Resume,
    id: SectionId,
    look: Look,
    template: Template,
    isAside: boolean,
): Block[] {
    const mark = template.dash ? '–' : '•';
    if (id === 'summary')
        return paragraphsOf(resume.texts.summary).map((one) => ({
            kind: 'para',
            html: `<div class="txt" dir="auto">${esc(one)}</div>`,
        }));
    if (id === 'affiliations') return pointBlocks(pointsOf(resume.texts[id]), mark);
    if (id === 'interests')
        return [
            {
                kind: 'para',
                html: `<div class="txt" dir="auto">${esc(linesOf(resume.texts[id]).join(', '))}</div>`,
            },
        ];
    if (id === 'references' && resume.onRequest)
        return [{ kind: 'para', html: '<div class="txt">Available on request</div>' }];
    if (id === 'skills') return skillBlocks(resume, template, mark, isAside);
    if (id === 'languages')
        return entriesOf(resume, id).map(({ v }) => {
            const level = levelOf(v);
            const name = `<b>${esc(v.title ?? '')}</b>`;
            if (template.bars && level)
                return {
                    kind: 'lang',
                    html: `${pair('top', name, esc(level.name))}<div class="track"><div class="fill" style="width:${level.share * 100}%"></div></div>`,
                };
            return {
                kind: 'lang',
                html: isAside
                    ? name + box('low', level ? esc(level.name) : '')
                    : pair('top', name, level ? esc(level.name) : ''),
            };
        });
    if (id === 'publications')
        return entriesOf(resume, id).map(({ v }) => {
            const all = citationOf(v, look.dates);
            const site = shortLink(v.link ?? '');
            const words = site ? all.slice(0, -1) : all;
            return {
                kind: 'para',
                html: `<div class="txt" dir="auto">${[esc(words.join(' ')), site && linked(site, hrefOf(v.link ?? ''))].filter(Boolean).join(' ')}</div>`,
            };
        });
    const isByPlace = SECTIONS[id].kind === 'jobs' || id === 'education';
    const isPlaceFirst = template.entry === 'org' || template.entry === 'caps';
    const entry = isAside ? 'stack' : isPlaceFirst && !isByPlace ? 'title' : template.entry;
    const shape = { ...template, entry } as Template;
    return groupsOf(resume, id, look.dates).flatMap((group) => groupBlocks(group, shape, mark));
}

function headingOf(title: string, id: SectionId | 'contact', template: Template, color: string) {
    const words = esc(title);
    if (template.heading === 'diamond')
        return `<span class="gem"></span><span>${words}</span><span class="line"></span>`;
    if (template.heading === 'icon') {
        const icon = id === 'contact' ? UserIcon : (SECTION_ICONS[id] ?? File01Icon);
        return `${picture(icon, color, 17)}<span>${words}</span>`;
    }
    if (template.heading === 'center') return `<span>${smallCaps(title)}</span>`;
    return `<span>${words}</span>`;
}

export function buildSheet(resume: Resume, look: Look, photo?: string): Sheet {
    const template = templateOf(look.template);
    const { name = '', headline = '' } = resume.contact;
    const isDark = template.side?.look === 'dark';
    const isBand = template.head === 'band';
    const accent = readable(look.color, '#ffffff');
    const tint = mixed(look.color, 0.1);
    const bandInk = inkOn(look.color);
    const asideBack = isDark ? look.color : template.side?.look === 'tint' ? tint : '#ffffff';
    const asideInk = isDark ? inkOn(look.color) : '#26303b';
    const asideAccent = isDark ? inkOn(look.color) : readable(look.color, asideBack);
    const contacts = contactOf(resume);
    const contactHtml = (color: string, by: string) =>
        contacts
            .map(({ kind, text, href }) => {
                const icon = template.icons
                    ? picture(CONTACT_ICONS[kind] ?? Link01Icon, color, 13)
                    : '';
                return `<span class="ci">${icon}<span>${linked(text, href)}</span></span>`;
            })
            .join(by);
    const shownName =
        template.name === 'small'
            ? smallCaps(name.trim())
            : esc(template.name === 'caps' ? name.trim().toUpperCase() : name.trim());
    const face =
        photo && look.showPhoto && template.photo
            ? `<img class="face" src="${esc(photo)}" alt="">`
            : '';
    const inAside = Boolean(template.contactAside);
    const by = template.icons ? ' ' : '<span class="sep"> | </span>';
    const headInk = isBand ? bandInk : template.head === 'tint' ? readable(accent, tint) : accent;
    const head =
        `${inAside ? '' : face}<div class="who">` +
        `${shownName ? `<h1 dir="auto">${shownName}</h1>` : ''}` +
        `${headline.trim() ? `<div class="headline" dir="auto">${esc(headline.trim())}</div>` : ''}` +
        `${inAside ? '' : box('contacts', contactHtml(headInk, by))}</div>`;
    const heading = (title: string, id: SectionId | 'contact', isAside: boolean): Block => ({
        kind: 'heading',
        next: true,
        html: headingOf(title, id, template, isAside ? asideAccent : accent),
    });
    const order = orderOf(resume, template.first ?? []).filter(
        (id) => resume.on.includes(id) && hasContent(resume, id),
    );
    const section = (id: SectionId, isAside: boolean) => [
        heading(titleOf(resume, id), id, isAside),
        ...sectionBlocks(resume, id, look, template, isAside),
    ];
    const isHeld = (id: SectionId) => Boolean(template.side?.holds.includes(id));
    const side: Block[] | undefined = template.side && [
        ...(inAside && face ? [{ kind: 'photo', html: face }] : []),
        ...(inAside && contacts.length
            ? [
                  heading('Contact', 'contact', true),
                  { kind: 'contacts', html: contactHtml(asideAccent, ' ') },
              ]
            : []),
        ...order.filter(isHeld).flatMap((id) => section(id, true)),
    ];
    const vars = {
        accent,
        tint,
        band: look.color,
        'band-ink': bandInk,
        'head-ink': headInk,
        'aside-back': asideBack,
        'aside-ink': asideInk,
        'aside-accent': asideAccent,
        'aside-line': isDark ? mixed(asideInk, 0.35, look.color) : mixed(look.color, 0.35),
        line: mixed(accent, 0.45),
        air: AIR[look.spacing],
        'font-head': `'Resume ${look.headingFont}'`,
        'font-body': `'Resume ${look.bodyFont}'`,
    };
    return {
        name: name.trim(),
        size: SIZES[look.paper],
        classes: [
            `head-${template.head}`,
            `h-${template.heading}`,
            `e-${template.entry}`,
            template.side ? `side-${template.side.at} aside-${template.side.look}` : '',
            look.align === 'Justified' ? 'justified' : '',
            template.icons ? 'icons' : '',
            inAside ? 'lead' : '',
        ]
            .filter(Boolean)
            .join(' '),
        vars: Object.entries(vars)
            .map(([key, value]) => `--${key}:${value}`)
            .join(';'),
        head,
        headInMain: inAside,
        main: order.filter((id) => !isHeld(id)).flatMap((id) => section(id, false)),
        ...(side ? { side } : {}),
    };
}
