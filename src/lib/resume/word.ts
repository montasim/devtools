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
    shortLink,
    skillsOf,
    titleOf,
    type Point,
    type Resume,
    type SectionId,
} from '@/lib/resume/model';
import { templateOf } from '@/lib/resume/templates';

const PAPER = {
    A4: { width: 11906, height: 16838 },
    'US Letter': { width: 12240, height: 15840 },
};
const MARGIN = 1080;
const AIR = { Compact: 0.7, Normal: 1, Roomy: 1.35 };
const PHOTO_SIDE = 92;
const REAL_NAMES: Record<string, string> = {
    'Source Serif': 'Source Serif 4',
    'Source Sans': 'Source Sans 3',
};

async function wordFile(resume: Resume, look: Look, photo?: string) {
    const D = await import('docx');
    type Child = InstanceType<typeof D.TextRun> | InstanceType<typeof D.ExternalHyperlink>;
    const template = templateOf(look.template);
    const size = PAPER[look.paper];
    const color = look.color.slice(1);
    const headFont = REAL_NAMES[look.headingFont] ?? look.headingFont;
    const bodyFont = REAL_NAMES[look.bodyFont] ?? look.bodyFont;
    const gap = (points: number) => Math.round(points * 20 * AIR[look.spacing]);
    const isCentered = template.head === 'center';
    const center = isCentered ? { alignment: D.AlignmentType.CENTER } : {};
    const run = (text: string, more: { bold?: boolean; italics?: boolean } = {}) =>
        new D.TextRun({ text, ...more });
    const linked = (text: string, href: string): Child =>
        href ? new D.ExternalHyperlink({ link: href, children: [new D.TextRun(text)] }) : run(text);
    const line = (children: Child[], before = 0, keepNext = false) =>
        new D.Paragraph({
            children,
            keepNext,
            spacing: { before: gap(before) },
            tabStops: [{ type: D.TabStopType.RIGHT, position: size.width - MARGIN * 2 }],
        });
    const words = (text: string, before = 0) =>
        new D.Paragraph({
            children: [new D.TextRun(text)],
            spacing: { before: gap(before) },
            ...(look.align === 'Justified' ? { alignment: D.AlignmentType.BOTH } : {}),
        });
    const bullets = (points: Point[]) =>
        points.map(
            ({ text, sub }) =>
                new D.Paragraph({
                    children: [new D.TextRun(text)],
                    numbering: { reference: 'points', level: sub ? 1 : 0 },
                    spacing: { before: gap(1.5) },
                }),
        );
    const pair = (left: Child[], right: string, before = 0, keepNext = false) =>
        line(
            [...left, ...(right ? [new D.TextRun({ text: `\t${right}` })] : [])],
            before,
            keepNext,
        );

    const bodyOf = (id: SectionId) => {
        if (id === 'summary') return paragraphsOf(resume.texts.summary).map((one) => words(one, 2));
        if (id === 'affiliations') return bullets(pointsOf(resume.texts[id]));
        if (id === 'interests') return [words(linesOf(resume.texts[id]).join(', '), 2)];
        if (id === 'references' && resume.onRequest) return [words('Available on request', 2)];
        if (id === 'skills')
            return entriesOf(resume, id).flatMap(({ v }) => {
                const title = v.title?.trim();
                const skills = skillsOf(v.list).join(', ');
                return [
                    line(
                        [
                            ...(title ? [run(skills ? `${title}: ` : title, { bold: true })] : []),
                            ...(skills ? [run(skills)] : []),
                        ],
                        2,
                    ),
                    ...bullets(pointsOf(v.points)),
                ];
            });
        if (id === 'languages')
            return entriesOf(resume, id).map(({ v }) =>
                pair([run(v.title?.trim() ?? '', { bold: true })], levelOf(v)?.name ?? '', 2),
            );
        if (id === 'publications')
            return entriesOf(resume, id).map(({ v }) => {
                const all = citationOf(v, look.dates);
                const site = shortLink(v.link ?? '');
                return line(
                    [
                        run(`${(site ? all.slice(0, -1) : all).join(' ')}${site ? ' ' : ''}`),
                        ...(site ? [linked(site, hrefOf(v.link ?? ''))] : []),
                    ],
                    3,
                );
            });
        return groupsOf(resume, id, look.dates).flatMap((group) => {
            const isShared = group.rows.length !== 1;
            const site = group.link
                ? [line([linked(shortLink(group.link), hrefOf(group.link))])]
                : [];
            return [
                ...(isShared
                    ? [pair([run(group.org, { bold: true })], group.place, 6, true), ...site]
                    : []),
                ...group.rows.flatMap((row) => {
                    const org = isShared ? '' : group.org;
                    const place = row.place || (isShared ? '' : group.place);
                    const top = row.title || org;
                    return [
                        pair(
                            top ? [run(top, isShared ? { italics: true } : { bold: true })] : [],
                            row.dates,
                            isShared ? 3 : 6,
                            true,
                        ),
                        ...((row.title && org) || place
                            ? [pair(row.title && org ? [run(org)] : [], place)]
                            : []),
                        ...(isShared ? [] : site),
                        ...(row.notes.length ? [words(row.notes.join(' · '))] : []),
                        ...bullets(row.points),
                    ];
                }),
            ];
        });
    };

    const face =
        photo && look.showPhoto && template.photo
            ? [
                  new D.ImageRun({
                      type: 'png',
                      data: photo.slice(photo.indexOf(',') + 1),
                      transformation: { width: PHOTO_SIDE, height: PHOTO_SIDE },
                      altText: { name: 'Photo', description: 'Photo', title: 'Photo' },
                      floating: {
                          horizontalPosition: {
                              relative: D.HorizontalPositionRelativeFrom.MARGIN,
                              align: D.HorizontalPositionAlign.RIGHT,
                          },
                          verticalPosition: {
                              relative: D.VerticalPositionRelativeFrom.MARGIN,
                              align: D.VerticalPositionAlign.TOP,
                          },
                          wrap: { type: D.TextWrappingType.SQUARE, side: D.TextWrappingSide.LEFT },
                          margins: { left: 114_300, bottom: 57_150 },
                      },
                  }),
              ]
            : [];
    const contact = contactOf(resume).flatMap(({ text, href }, at): Child[] => [
        ...(at ? [run(' | ')] : []),
        linked(text, href),
    ]);
    const { name = '', headline = '' } = resume.contact;
    const document = new D.Document({
        title: name.trim(),
        creator: name.trim(),
        styles: {
            default: {
                document: { run: { font: bodyFont, size: 20, color: '26303B' } },
                title: {
                    run: { font: headFont, size: 46, bold: true, color },
                    paragraph: { spacing: { after: 20 } },
                },
                heading1: {
                    run: { font: headFont, size: 23, bold: true, color },
                    paragraph: { spacing: { before: gap(13), after: gap(2) } },
                },
            },
        },
        numbering: {
            config: [
                {
                    reference: 'points',
                    levels: [
                        [0, template.dash ? '–' : '•', 300],
                        [1, '–', 620],
                    ].map(([level, text, left]) => ({
                        level: Number(level),
                        format: D.LevelFormat.BULLET,
                        text: String(text),
                        style: { paragraph: { indent: { left: Number(left), hanging: 220 } } },
                    })),
                },
            ],
        },
        sections: [
            {
                properties: {
                    page: {
                        size,
                        margin: { top: 900, bottom: 900, left: MARGIN, right: MARGIN },
                    },
                },
                children: [
                    ...(name.trim()
                        ? [
                              new D.Paragraph({
                                  heading: D.HeadingLevel.TITLE,
                                  children: [...face, new D.TextRun(name.trim())],
                                  ...center,
                              }),
                          ]
                        : []),
                    ...(headline.trim()
                        ? [
                              new D.Paragraph({
                                  children: [new D.TextRun({ text: headline.trim(), size: 24 })],
                                  ...center,
                              }),
                          ]
                        : []),
                    ...(contact.length
                        ? [
                              new D.Paragraph({
                                  children: contact,
                                  spacing: { before: gap(3) },
                                  ...center,
                              }),
                          ]
                        : []),
                    ...orderOf(resume, template.first ?? [])
                        .filter((id) => resume.on.includes(id) && hasContent(resume, id))
                        .flatMap((id) => [
                            new D.Paragraph({
                                heading: D.HeadingLevel.HEADING_1,
                                keepNext: true,
                                children: [new D.TextRun(titleOf(resume, id))],
                                border: {
                                    bottom: {
                                        style: D.BorderStyle.SINGLE,
                                        size: 4,
                                        space: 1,
                                        color,
                                    },
                                },
                                ...(template.heading === 'center' ? center : {}),
                            }),
                            ...bodyOf(id),
                        ]),
                ],
            },
        ],
    });
    return { document, Packer: D.Packer };
}

export async function resumeWord(resume: Resume, look: Look, photo?: string) {
    const { document, Packer } = await wordFile(resume, look, photo);
    return Packer.toBlob(document);
}

export async function resumeWordText(resume: Resume, look: Look) {
    const { document, Packer } = await wordFile(resume, look);
    return Packer.toBase64String(document);
}
