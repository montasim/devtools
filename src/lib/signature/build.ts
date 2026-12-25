import {
    DEFAULT_COLOR,
    FONTS,
    FONT_SIZES,
    PHOTO_BORDERS,
    PHOTO_SIZES,
    SHAPES,
    SLOGAN_MAX_LENGTH,
    SOCIALS,
    TEMPLATE_IDS,
    readSignature,
    type SignatureState,
    type TemplateId,
} from '@/lib/signature/config';
import {
    iconPath,
    inkOn,
    isContactIcon,
    type ContactIconKey,
    type IconKey,
} from '@/lib/signature/icons';

const MUTED = '#6b7280';
const RULE = '#e5e7eb';
const PANEL = '#f6f7f9';
const PAPER = '#fffaf0';
const SERIF = "Georgia,'Times New Roman',Times,serif";

const esc = (s: string) =>
    s.replace(
        /[&<>"']/g,
        (c) =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
    );
export const bareUrl = (u: string) =>
    u
        .trim()
        .replace(/^https?:\/\//i, '')
        .replace(/^www\./i, '')
        .replace(/\/+$/, '');
const fullUrl = (u: string) =>
    bareUrl(u) ? (/^https?:\/\//i.test(u.trim()) ? u.trim() : 'https://' + bareUrl(u)) : '';
const tel = (p: string) => 'tel:' + p.replace(/[^\d+]/g, '');
const isHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);

const ALIGN_MARGIN = {
    center: 'margin-left:auto;margin-right:auto;',
    right: 'margin-left:auto;margin-right:0;',
};
const TB = (inner: string, attrs = '') => {
    const align = /align="(center|right)"/.exec(attrs)?.[1] as
        keyof typeof ALIGN_MARGIN | undefined;
    return `<table cellpadding="0" cellspacing="0" border="0"${attrs} style="border-collapse:collapse;${align ? ALIGN_MARGIN[align] : ''}">${inner}</table>`;
};
const TBS = (inner: string) =>
    `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">${inner}</table>`;
const TD = (inner: string, style = '', attrs = '') =>
    `<td${attrs} style="padding:0;vertical-align:top;${style}">${inner}</td>`;
const TR = (...cells: string[]) => `<tr>${cells.join('')}</tr>`;

function createKit(s: SignatureState, origin: string) {
    const f = s.fields;
    const theme = isHex(s.color) ? s.color : DEFAULT_COLOR;
    const onTheme = inkOn(theme);
    const text = isHex(f.textColor) ? f.textColor : '#1f2937';
    const link = isHex(f.linkColor) ? f.linkColor : text;
    const ff = FONTS[s.font].stack;
    const base = FONT_SIZES[s.fontSize].px;
    const photoPx = PHOTO_SIZES[s.photoSize].px;
    const radius = SHAPES[s.shape].radius;
    const name = [f.first, f.last].filter(Boolean).join(' ');
    const cols = s.showPhoto ? 2 : 1;

    const T = (size: number, color: string, extra = '') =>
        `font-family:${ff};font-size:${size}px;line-height:${Math.round(size * 1.45)}px;color:${color};${extra}`;
    const photoSrc = () => fullUrl(f.photo);
    const img = (src: string, w: number, r: string, alt: string) =>
        `<img src="${esc(src)}" width="${w}" height="${w}" alt="${esc(alt)}" style="display:block;width:${w}px;height:${w}px;border:0;border-radius:${r};">`;
    const icon = (key: IconKey, size: number, alt: string, uniform = false) => {
        const custom = s.customIcons[key].trim();
        if (custom) return img(fullUrl(custom), size, '0', alt);
        const style = !isContactIcon(key)
            ? s.socialIconStyle
            : uniform
              ? s.socialIconStyle === 'brand'
                  ? 'solid'
                  : s.socialIconStyle
              : s.contactIconStyle;
        return img(
            origin + iconPath(style, theme, key),
            size,
            style === 'outline' ? '0' : '50%',
            alt,
        );
    };
    const a = (href: string, label: string) =>
        `<a href="${esc(href)}" target="_blank" style="color:${link};text-decoration:none;">${esc(label)}</a>`;

    const RING_GAP = 3;
    const photo = (size: number = photoPx, ringColor = theme) => {
        if (!s.showPhoto) return '';
        if (s.photoBorder === 'none') return img(photoSrc(), size, radius, name);
        const line = PHOTO_BORDERS[s.photoBorder].px;
        const ring = RING_GAP + line;
        const ringRadius =
            radius === '50%' ? '50%' : radius === '0' ? '0' : `${parseInt(radius, 10) + ring}px`;
        return `<div style="display:inline-block;padding:${RING_GAP}px;border:${line}px solid ${ringColor};border-radius:${ringRadius};line-height:0;font-size:0;">${img(photoSrc(), size - ring * 2, radius, name)}</div>`;
    };

    const sloganText = f.slogan.trim().slice(0, SLOGAN_MAX_LENGTH);
    const slogan = (align: 'left' | 'center' = 'left', maxWidth: number | 'line', extra = '') => {
        if (!sloganText) return '';
        const accent = s.sloganStyle === 'accent';
        const italic = s.sloganStyle === 'plain' ? '' : 'font-style:italic;';
        const bar =
            accent && align === 'left' ? `border-left:2px solid ${theme};padding-left:8px;` : '';
        const center = align === 'center' ? 'margin:0 auto;' : '';
        const width = maxWidth === 'line' ? 'white-space:nowrap;' : `max-width:${maxWidth}px;`;
        return `<div style="${T(base - 1, accent ? theme : MUTED, `${italic}${bar}${width}${center}text-align:${align};${extra}`)}">${esc(sloganText)}</div>`;
    };

    type NameStyle =
        | 'default'
        | 'dark'
        | 'elegant'
        | 'accent'
        | 'pill'
        | 'underline'
        | 'headline'
        | 'inline'
        | 'brand'
        | 'smallcaps'
        | 'serif'
        | 'script';
    const nameBlock = (align: 'left' | 'center' = 'left', style: NameStyle = 'default') => {
        const ta = `text-align:${align};`;
        const dark = style === 'dark';
        const ink = dark ? onTheme : text;
        const role = [f.title, f.dept].filter(Boolean).map(esc).join(', ');
        const roleColor =
            style === 'elegant' ||
            style === 'inline' ||
            style === 'brand' ||
            style === 'smallcaps' ||
            style === 'serif' ||
            style === 'script'
                ? MUTED
                : style === 'headline' || style === 'accent'
                  ? theme
                  : ink;
        const companyUrl = fullUrl(f.companyUrl);
        const company = (color: string) =>
            companyUrl
                ? `<a href="${esc(companyUrl)}" target="_blank" style="color:${color};font-weight:bold;text-decoration:none;">${esc(f.company)}</a>`
                : `<span style="font-weight:bold;">${esc(f.company)}</span>`;
        const atCompany = f.company
            ? `<span style="font-weight:normal;">&nbsp;at&nbsp;</span>${company(roleColor)}`
            : '';
        const sep = `<span style="color:${dark ? onTheme : theme};">&nbsp;|&nbsp;</span>`;
        const org = f.title
            ? ''
            : [f.dept && esc(f.dept), f.company && company(ink)].filter(Boolean).join(sep);
        const underName =
            s.sloganPosition === 'name' && !dark ? slogan(align, 300, 'padding-top:4px;') : '';
        const pronouns = f.pronouns
            ? `<div style="${T(base - 1, dark ? onTheme : MUTED, ta)}">${esc(f.pronouns)}</div>`
            : '';

        if (style === 'inline') {
            const dot = `<span style="color:${theme};">&nbsp;&middot;&nbsp;</span>`;
            const rest = f.title
                ? [role + atCompany]
                : [f.dept && esc(f.dept), f.company && company(MUTED)].filter(Boolean);
            return (
                `<div style="${T(base + 2, text, ta)}"><span style="font-weight:bold;">${esc(name)}</span>${rest.length ? `<span style="color:${MUTED};">${dot}${rest.join(dot)}</span>` : ''}</div>` +
                pronouns +
                underName
            );
        }

        const NAME_CSS: Partial<Record<NameStyle, string>> = {
            elegant: T(base + 7, ink, 'font-weight:normal;letter-spacing:0.2px;'),
            headline: T(base + 11, ink, 'font-weight:bold;letter-spacing:-0.5px;'),
            brand: T(base + 5, theme, 'font-weight:bold;'),
            smallcaps: T(
                base + 1,
                ink,
                'font-weight:bold;text-transform:uppercase;letter-spacing:2.5px;',
            ),
            serif: T(base + 7, ink, `font-family:${SERIF};font-weight:normal;`),
            script: T(base + 12, ink, `font-family:${SERIF};font-style:italic;font-weight:normal;`),
        };
        const TITLE_CSS: Partial<Record<NameStyle, string>> = {
            elegant: T(
                base - 2,
                MUTED,
                'text-transform:uppercase;letter-spacing:1.5px;padding-top:2px;',
            ),
            headline: T(
                base - 2,
                theme,
                'font-weight:bold;text-transform:uppercase;letter-spacing:1.2px;',
            ),
            accent: T(base, theme, 'font-weight:bold;'),
            brand: T(base, MUTED),
            underline: T(base, ink, 'padding-top:6px;'),
            smallcaps: T(base, MUTED, 'font-style:italic;padding-top:2px;'),
            serif: T(base, MUTED, `font-family:${SERIF};font-style:italic;`),
            script: T(
                base - 2,
                MUTED,
                'text-transform:uppercase;letter-spacing:1.5px;padding-top:2px;',
            ),
        };
        const nameCss = (NAME_CSS[style] ?? T(base + 5, ink, 'font-weight:bold;')) + ta;
        const nameHtml =
            style === 'underline'
                ? TB(
                      TR(
                          TD(
                              esc(name),
                              `${nameCss}padding-bottom:4px;border-bottom:2px solid ${theme};`,
                          ),
                      ),
                      align === 'center' ? ' align="center"' : '',
                  )
                : `<div style="${nameCss}">${esc(name)}</div>`;
        const titleCss = (TITLE_CSS[style] ?? T(base, ink)) + ta;
        const title = !f.title
            ? ''
            : style === 'pill'
              ? `<div style="${T(base, ink, `padding:4px 0 2px;${ta}`)}">${titlePill(role)}${atCompany}</div>`
              : `<div style="${titleCss}">${role}${atCompany}</div>`;
        return (
            nameHtml +
            title +
            (org ? `<div style="${T(base, ink, ta)}">${org}</div>` : '') +
            pronouns +
            underName
        );
    };

    const contactItems = () => {
        const phones = [f.office, f.mobile].filter(Boolean);
        const items: Array<{ key: ContactIconKey; html: string }> = [];
        if (phones.length > 1 && s.customIcons.mobile.trim())
            items.push(
                { key: 'phone', html: a(tel(f.office), f.office) },
                { key: 'mobile', html: a(tel(f.mobile), f.mobile) },
            );
        else if (phones.length)
            items.push({
                key: f.office ? 'phone' : 'mobile',
                html: phones
                    .map((p) => a(tel(p), p))
                    .join(`<span style="color:${MUTED};">&nbsp;|&nbsp;</span>`),
            });
        if (f.email) items.push({ key: 'email', html: a('mailto:' + f.email, f.email) });
        if (f.web) items.push({ key: 'web', html: a(fullUrl(f.web), bareUrl(f.web)) });
        if (f.address) items.push({ key: 'location', html: esc(f.address) });
        return items;
    };

    const contacts = (only?: Array<'phone' | 'email' | 'web' | 'location'>) => {
        let list = contactItems();
        if (only) list = list.filter((it) => only.includes(it.key === 'mobile' ? 'phone' : it.key));
        if (!list.length) return '';
        return TB(
            list
                .map((it, i) => {
                    const pb = i < list.length - 1 ? 5 : 0;
                    return TR(
                        s.showIcons
                            ? TD(
                                  icon(it.key, 18, ''),
                                  `padding:0 8px ${pb}px 0;vertical-align:middle;width:18px;`,
                              )
                            : '',
                        TD(
                            it.html,
                            `${T(base, text, 'white-space:nowrap;')}padding:0 0 ${pb}px 0;vertical-align:middle;`,
                        ),
                    );
                })
                .join(''),
        );
    };

    const socials = (align: 'left' | 'center' | 'right' = 'left') => {
        const list = SOCIALS.filter((so) => f[so.key]);
        if (!list.length) return '';
        const cells = list.map((so, i) =>
            TD(
                `<a href="${esc(fullUrl(f[so.key]))}" target="_blank" style="text-decoration:none;">${icon(so.key, 24, so.label)}</a>`,
                `padding:0 ${i < list.length - 1 ? 6 : 0}px 0 0;vertical-align:middle;`,
            ),
        );
        return TB(TR(...cells), align === 'left' ? '' : ` align="${align}"`);
    };

    const iconLinks = (align: 'left' | 'center' = 'left') => {
        const phone = f.mobile || f.office;
        const list: Array<{ key: IconKey; href: string; alt: string }> = [
            ...(phone
                ? [
                      {
                          key: (f.mobile ? 'mobile' : 'phone') as IconKey,
                          href: tel(phone),
                          alt: phone,
                      },
                  ]
                : []),
            ...(f.email
                ? [{ key: 'email' as IconKey, href: 'mailto:' + f.email, alt: f.email }]
                : []),
            ...(f.web
                ? [{ key: 'web' as IconKey, href: fullUrl(f.web), alt: bareUrl(f.web) }]
                : []),
            ...SOCIALS.filter((so) => f[so.key]).map((so) => ({
                key: so.key,
                href: fullUrl(f[so.key]),
                alt: so.label,
            })),
        ];
        if (!list.length) return '';
        return TB(
            TR(
                ...list.map((it, i) =>
                    TD(
                        `<a href="${esc(it.href)}" target="_blank" style="text-decoration:none;">${icon(it.key, 24, it.alt, true)}</a>`,
                        `padding:0 ${i < list.length - 1 ? 8 : 0}px 0 0;vertical-align:middle;`,
                    ),
                ),
            ),
            align === 'center' ? ' align="center"' : '',
        );
    };

    const cta = (align: 'left' | 'center' | 'right' = 'left') => {
        const href = fullUrl(f.ctaUrl || f.web);
        if (!f.ctaText || !href) return '';
        return TB(
            TR(
                TD(
                    `<a href="${esc(href)}" target="_blank" style="${T(base, onTheme, 'font-weight:bold;text-decoration:none;display:inline-block;')}">${esc(f.ctaText)}</a>`,
                    `background-color:${theme};border-radius:6px;padding:7px 14px;vertical-align:middle;`,
                    ` bgcolor="${theme}"`,
                ),
            ),
            align === 'left' ? '' : ` align="${align}"`,
        );
    };

    const hr = (width: number | 'fill' = 'fill', color = RULE, h = 1) =>
        width === 'fill'
            ? `<div style="height:0;line-height:0;font-size:0;border-top:${h}px solid ${color};">&nbsp;</div>`
            : TB(
                  TR(
                      TD(
                          '&nbsp;',
                          `width:${width}px;height:${h}px;line-height:${h}px;font-size:${h}px;background-color:${color};`,
                          ` width="${width}" height="${h}" bgcolor="${color}"`,
                      ),
                  ),
              );

    const stack = (gap: number, ...blocks: string[]) => {
        const b = blocks.filter(Boolean);
        return b.length
            ? TB(b.map((x, i) => TR(TD(x, i ? `padding-top:${gap}px;` : ''))).join(''))
            : '';
    };

    const row = (gap: number, ...blocks: string[]) => {
        const b = blocks.filter(Boolean);
        return b.length
            ? TB(
                  TR(
                      ...b.map((x, i) =>
                          TD(x, `vertical-align:middle;${i ? `padding-left:${gap}px;` : ''}`),
                      ),
                  ),
              )
            : '';
    };

    const underlinedName = () => stack(10, nameBlock(), hr('fill', theme));

    const centered = (html: string) => (html ? TB(TR(TD(html)), ' align="center"') : '');

    const tint = (amount: number) =>
        '#' +
        [1, 3, 5]
            .map((i) => {
                const c = parseInt(theme.slice(i, i + 2), 16);
                return Math.round(c + (255 - c) * amount)
                    .toString(16)
                    .padStart(2, '0');
            })
            .join('');

    const monogram = (size: number = photoPx) => {
        const letters = [f.first, f.last]
            .map((p) => p.trim().split(/\s+/)[0]?.[0] ?? '')
            .join('')
            .toUpperCase();
        return TB(
            TR(
                TD(
                    esc(letters),
                    `${T(Math.round(size * 0.36), onTheme, `font-weight:bold;line-height:${size}px;`)}width:${size}px;height:${size}px;text-align:center;vertical-align:middle;background-color:${theme};border-radius:${radius};`,
                    ` width="${size}" height="${size}" bgcolor="${theme}" align="center"`,
                ),
            ),
        );
    };

    const titlePill = (html: string) =>
        html
            ? `<span style="${T(base - 2, onTheme, `font-weight:bold;background-color:${theme};border-radius:10px;padding:2px 9px;white-space:nowrap;`)}">${html}</span>`
            : '';

    const contactsInline = () => {
        const list = contactItems();
        if (!list.length) return '';
        return TB(
            TR(
                ...list.flatMap((it, i) => {
                    const gap = i < list.length - 1 ? 'padding-right:16px;' : '';
                    return [
                        s.showIcons
                            ? TD(
                                  icon(it.key, 16, ''),
                                  'padding-right:6px;vertical-align:middle;width:16px;',
                              )
                            : '',
                        TD(
                            it.html,
                            `${T(base - 1, text, 'white-space:nowrap;')}vertical-align:middle;${gap}`,
                        ),
                    ];
                }),
            ),
        );
    };

    const contactsText = (align: 'left' | 'center' = 'left') => {
        const list = contactItems();
        if (!list.length) return '';
        const dot = `<span style="color:${theme};">&nbsp;&middot;&nbsp;</span>`;
        return `<div style="${T(base - 1, text, `text-align:${align};`)}">${list.map((it) => it.html).join(dot)}</div>`;
    };

    const ornament = () =>
        `<div style="${T(base, theme, 'text-align:center;letter-spacing:6px;')}">&mdash;&#10022;&mdash;</div>`;

    const contactsLines = () =>
        contactItems()
            .map((it) => `<div style="${T(base, text)}">${it.html}</div>`)
            .join('');

    const box = (inner: string, style: string, bg?: string) =>
        TBS(
            TR(
                TD(
                    inner,
                    (bg ? `background-color:${bg};` : '') + style,
                    bg ? ` bgcolor="${bg}"` : '',
                ),
            ),
        );

    const LABELS: Record<ContactIconKey, string> = {
        phone: 'T',
        mobile: 'M',
        email: 'E',
        web: 'W',
        location: 'A',
    };
    const contactsLabeled = () => {
        const list = contactItems();
        if (!list.length) return '';
        return TB(
            list
                .map((it, i) => {
                    const pb = i < list.length - 1 ? 4 : 0;
                    return TR(
                        TD(
                            LABELS[it.key],
                            `${T(base, theme, 'font-weight:bold;')}padding:0 10px ${pb}px 0;width:12px;`,
                        ),
                        TD(
                            it.html,
                            `${T(base, text, 'white-space:nowrap;')}padding:0 0 ${pb}px 0;`,
                        ),
                    );
                })
                .join(''),
        );
    };

    const photoCell = (style = '', attrs = '') => (s.showPhoto ? TD(photo(), style, attrs) : '');

    return {
        s,
        theme,
        onTheme,
        cols,
        photo,
        nameBlock,
        underlinedName,
        centered,
        tint,
        monogram,
        titlePill,
        contactsInline,
        contactsText,
        contactsLabeled,
        iconLinks,
        contactsLines,
        box,
        ornament,
        slogan,
        contacts,
        socials,
        cta,
        hr,
        stack,
        row,
        photoCell,
    };
}

type Kit = ReturnType<typeof createKit>;

const TEMPLATE_LAYOUTS: Record<TemplateId, (k: Kit) => string> = {
    1: (k) =>
        TB(
            TR(
                k.s.showPhoto || k.socials()
                    ? TD(
                          k.stack(12, k.photo(), k.socials('center')),
                          'padding-right:20px;',
                          ' align="center"',
                      )
                    : '',
                TD(k.stack(10, k.underlinedName(), k.contacts(), k.cta())),
            ),
        ),
    2: (k) =>
        TB(
            (k.s.showPhoto ? TR(TD(k.centered(k.photo()))) : '') +
                TR(
                    TD(
                        k.nameBlock('center'),
                        k.s.showPhoto ? 'padding-top:12px;' : '',
                        ' align="center"',
                    ),
                ) +
                TR(TD(k.hr('fill', k.theme), 'padding-top:12px;')) +
                TR(TD(k.centered(k.contacts()), 'padding-top:12px;')) +
                (k.socials() || k.cta()
                    ? TR(
                          TD(
                              k.stack(10, k.socials('center'), k.cta('center')),
                              'padding-top:14px;',
                              ' align="center"',
                          ),
                      )
                    : ''),
        ),
    3: (k) =>
        TB(
            TR(
                k.photoCell('padding-right:14px;vertical-align:middle;'),
                TD(k.nameBlock(), 'padding-right:18px;vertical-align:middle;'),
                TD(
                    k.contacts(),
                    `padding-left:18px;border-left:2px solid ${k.theme};vertical-align:middle;`,
                ),
            ) +
                TR(TD(k.hr('fill'), 'padding-top:14px;', ` colspan="${k.cols + 1}"`)) +
                TR(
                    TD(
                        k.row(16, k.socials(), k.cta()),
                        'padding-top:12px;',
                        ` colspan="${k.cols + 1}"`,
                    ),
                ),
        ),
    4: (k) =>
        TB(
            TR(
                TD(k.stack(10, k.underlinedName(), k.contacts(), k.cta()), 'padding-right:24px;'),
                k.s.showPhoto || k.socials()
                    ? TD(k.stack(12, k.photo(), k.socials('center')), '', ' align="center"')
                    : '',
            ),
        ),
    5: (k) =>
        TB(
            TR(
                TD(k.nameBlock(), 'padding-right:24px;vertical-align:middle;'),
                k.photoCell('vertical-align:middle;', ' align="right"'),
            ) +
                TR(TD(k.hr('fill'), 'padding-top:12px;', ` colspan="${k.cols}"`)) +
                TR(TD(k.contacts(), 'padding-top:12px;', ` colspan="${k.cols}"`)) +
                TR(TD(k.hr('fill', k.theme, 2), 'padding-top:12px;', ` colspan="${k.cols}"`)) +
                TR(
                    TD(
                        k.row(16, k.socials(), k.cta()),
                        'padding-top:12px;',
                        ` colspan="${k.cols}"`,
                    ),
                ),
        ),
    6: (k) =>
        TB(
            TR(
                TD(
                    k.stack(10, k.photo(), k.nameBlock()),
                    'padding-right:22px;vertical-align:middle;',
                ),
                TD(
                    k.stack(12, k.contacts(), k.socials(), k.cta()),
                    `padding-left:22px;border-left:1px solid ${k.theme};vertical-align:middle;`,
                ),
            ),
        ),
    7: (k) =>
        TB(
            TR(
                k.photoCell('padding-right:14px;vertical-align:middle;'),
                TD(k.nameBlock(), 'vertical-align:middle;'),
            ) +
                TR(TD(k.hr('fill', k.theme), 'padding-top:12px;', ` colspan="${k.cols}"`)) +
                TR(TD(k.contacts(), 'padding-top:12px;', ` colspan="${k.cols}"`)) +
                TR(
                    TD(
                        k.row(16, k.socials(), k.cta()),
                        'padding-top:12px;',
                        ` colspan="${k.cols}"`,
                    ),
                ),
        ),
    8: (k) =>
        TB(
            TR(
                k.photoCell('padding-right:14px;vertical-align:middle;'),
                TD(k.nameBlock(), 'vertical-align:middle;'),
            ) +
                TR(TD(k.hr('fill'), 'padding-top:12px;', ` colspan="${k.cols}"`)) +
                TR(
                    TD(
                        TB(
                            TR(
                                TD(k.contacts(['phone', 'email']), 'padding-right:24px;'),
                                TD(k.contacts(['web', 'location'])),
                            ),
                        ),
                        'padding-top:12px;',
                        ` colspan="${k.cols}"`,
                    ),
                ) +
                TR(
                    TD(
                        k.row(16, k.socials(), k.cta()),
                        'padding-top:12px;',
                        ` colspan="${k.cols}"`,
                    ),
                ),
        ),
    9: (k) =>
        TB(
            TR(
                TD(k.nameBlock(), 'padding-right:24px;vertical-align:middle;'),
                k.photoCell('vertical-align:middle;', ' align="right"'),
            ) +
                TR(TD(k.contacts(), 'padding-top:14px;', ` colspan="${k.cols}"`)) +
                TR(TD(k.hr('fill', k.theme), 'padding-top:12px;', ` colspan="${k.cols}"`)) +
                TR(
                    TD(
                        k.row(16, k.socials(), k.cta()),
                        'padding-top:12px;',
                        ` colspan="${k.cols}"`,
                    ),
                ),
        ),
    10: (k) =>
        TB(
            TR(
                k.photoCell('padding-right:20px;vertical-align:middle;'),
                TD(
                    k.stack(10, k.nameBlock(), k.contacts(), k.socials(), k.cta()),
                    k.s.showPhoto ? `padding-left:20px;border-left:2px solid ${k.theme};` : '',
                ),
            ),
        ),
    11: (k) =>
        TB(
            TR(
                TD(
                    k.stack(
                        10,
                        k.stack(6, k.nameBlock(), k.hr(28, k.theme, 2)),
                        k.contacts(),
                        k.socials(),
                        k.cta(),
                    ),
                    'padding-right:26px;',
                ),
                k.photoCell(),
            ),
        ),
    12: (k) =>
        TB(
            TR(TD(k.nameBlock(), 'padding-bottom:12px;', ` colspan="${k.cols}"`)) +
                TR(
                    k.photoCell('padding-right:18px;vertical-align:middle;'),
                    TD(
                        k.contacts(),
                        `vertical-align:middle;${k.s.showPhoto ? `padding-left:18px;border-left:1px solid ${RULE};` : ''}`,
                    ),
                ) +
                TR(
                    TD(
                        k.row(16, k.socials(), k.cta()),
                        'padding-top:14px;',
                        ` colspan="${k.cols}"`,
                    ),
                ),
        ),
    13: (k) =>
        TB(
            TR(
                TD(
                    k.row(14, k.photo(64, k.onTheme), k.nameBlock('left', 'dark')),
                    `background-color:${k.theme};border-radius:8px 8px 0 0;padding:16px 20px;`,
                    ` bgcolor="${k.theme}"`,
                ),
            ) +
                TR(
                    TD(
                        k.stack(
                            12,
                            k.s.sloganPosition === 'name' ? k.slogan('left', 300) : '',
                            k.contacts(),
                            k.row(16, k.socials(), k.cta()),
                        ),
                        `background-color:${PANEL};border-radius:0 0 8px 8px;padding:16px 20px;`,
                        ` bgcolor="${PANEL}"`,
                    ),
                ),
        ),
    14: (k) =>
        k.box(
            TB(
                TR(
                    k.s.showPhoto ? TD(k.photo(72), 'padding-right:18px;vertical-align:top;') : '',
                    TD(
                        k.stack(
                            12,
                            k.nameBlock('left', 'pill'),
                            k.contacts()
                                ? k.box(
                                      k.contacts(),
                                      `border:1px solid ${RULE};border-radius:8px;padding:10px 12px;`,
                                      '#ffffff',
                                  )
                                : '',
                            k.row(16, k.socials(), k.cta()),
                        ),
                    ),
                ),
            ),
            `border:1px solid ${RULE};border-radius:12px;padding:18px;`,
            PANEL,
        ),
    15: (k) =>
        k.row(
            14,
            k.photo(56),
            k.stack(6, k.nameBlock('left', 'inline'), k.contactsText(), k.socials()),
        ),
    16: (k) =>
        TB(
            TR(
                k.photoCell('padding-right:20px;vertical-align:middle;'),
                TD(
                    k.stack(
                        12,
                        k.nameBlock('left', 'elegant'),
                        k.hr('fill'),
                        k.contacts(),
                        k.row(16, k.socials(), k.cta()),
                    ),
                    'vertical-align:middle;',
                ),
            ),
        ),
    17: (k) =>
        TB(
            TR(
                TD(
                    k.stack(
                        10,
                        k.nameBlock('left', 'accent'),
                        k.hr('fill'),
                        k.contacts(),
                        k.row(16, k.socials(), k.cta()),
                    ),
                    `border-left:4px solid ${k.theme};padding-left:16px;`,
                ),
                k.photoCell('padding-left:24px;vertical-align:middle;'),
            ),
        ),
    18: (k) =>
        TB(
            TR(TD(k.row(14, k.photo(), k.nameBlock()))) +
                TR(TD('', 'height:12px;font-size:0;line-height:0;')) +
                TR(
                    TD(
                        TB(
                            TR(
                                TD(k.contacts(['phone', 'email']), 'padding-right:24px;'),
                                TD(k.contacts(['web', 'location'])),
                            ),
                        ),
                        `padding:10px 0;border-top:2px solid ${k.theme};border-bottom:2px solid ${k.tint(0.7)};`,
                    ),
                ) +
                TR(TD(k.row(16, k.socials(), k.cta()), 'padding-top:12px;')),
        ),
    19: (k) =>
        TB(
            TR(
                TD(
                    k.stack(
                        12,
                        k.nameBlock('left', 'underline'),
                        k.contacts(),
                        k.row(16, k.socials(), k.cta()),
                    ),
                    'padding-right:24px;vertical-align:middle;',
                ),
                k.photoCell('vertical-align:middle;'),
            ),
        ),
    20: (k) =>
        TB(
            TR(
                TD(k.monogram(64), 'padding-right:16px;vertical-align:top;'),
                TD(
                    k.stack(10, k.nameBlock(), k.contacts(), k.row(16, k.socials(), k.cta())),
                    `padding-left:16px;border-left:1px solid ${RULE};`,
                ),
            ),
        ),
    21: (k) =>
        TB(
            TR(TD(k.row(14, k.photo(56), k.nameBlock()))) +
                TR(TD(k.hr('fill', k.theme), 'padding-top:12px;')) +
                TR(TD(k.contactsInline(), 'padding-top:10px;')) +
                TR(TD(k.row(16, k.socials(), k.cta()), 'padding-top:12px;')),
        ),
    22: (k) =>
        TBS(
            TR(
                TD(
                    k.stack(
                        12,
                        k.centered(k.s.showPhoto ? k.photo(80) : k.monogram(80)),
                        k.socials('center'),
                    ),
                    `background-color:${k.tint(0.9)};border-radius:12px 0 0 12px;padding:18px;vertical-align:middle;`,
                    ` bgcolor="${k.tint(0.9)}" align="center"`,
                ),
                TD(
                    k.stack(10, k.nameBlock(), k.hr('fill', k.theme), k.contacts(), k.cta()),
                    `border:1px solid ${RULE};border-left:0;border-radius:0 12px 12px 0;padding:18px 20px;vertical-align:middle;`,
                ),
            ),
        ),
    23: (k) => {
        const strip = k.row(16, k.socials(), k.cta());
        return TB(
            TR(
                k.photoCell('padding-right:16px;vertical-align:middle;'),
                TD(k.stack(10, k.nameBlock(), k.contacts()), 'vertical-align:middle;'),
            ) +
                (strip
                    ? TR(TD('', 'height:14px;font-size:0;line-height:0;', ` colspan="${k.cols}"`)) +
                      TR(
                          TD(
                              strip,
                              `background-color:${k.tint(0.9)};border-radius:8px;padding:8px 12px;`,
                              ` colspan="${k.cols}" bgcolor="${k.tint(0.9)}"`,
                          ),
                      )
                    : ''),
        );
    },
    24: (k) =>
        TB(
            (k.s.showPhoto ? TR(TD(k.centered(k.photo(72)))) : '') +
                TR(
                    TD(
                        k.nameBlock('center'),
                        k.s.showPhoto ? 'padding-top:10px;' : '',
                        ' align="center"',
                    ),
                ) +
                TR(TD(k.centered(k.hr(28, k.theme, 2)), 'padding-top:10px;')) +
                TR(TD(k.centered(k.contactsInline()), 'padding-top:10px;')) +
                (k.socials() || k.cta()
                    ? TR(
                          TD(
                              k.stack(10, k.socials('center'), k.cta('center')),
                              'padding-top:12px;',
                              ' align="center"',
                          ),
                      )
                    : ''),
        ),
    25: (k) =>
        TB(
            TR(
                TD(
                    k.stack(
                        12,
                        k.nameBlock('left', 'headline'),
                        k.contactsInline(),
                        k.row(16, k.socials(), k.cta()),
                    ),
                    'padding-right:24px;vertical-align:middle;',
                ),
                k.photoCell('vertical-align:middle;'),
            ),
        ),
    26: (k) =>
        TB(
            TR(
                k.photoCell('padding-right:18px;vertical-align:middle;'),
                TD(
                    k.stack(
                        10,
                        k.nameBlock(),
                        k.hr('fill'),
                        k.contactsLabeled(),
                        k.row(16, k.socials(), k.cta()),
                    ),
                    'vertical-align:middle;',
                ),
            ),
        ),
    27: (k) =>
        TB(
            TR(
                k.s.showPhoto ? TD(k.photo(), 'padding-right:20px;vertical-align:middle;') : '',
                TD(
                    k.stack(10, k.nameBlock('left', 'brand'), k.row(16, k.iconLinks(), k.cta())),
                    `padding-left:20px;border-left:3px solid ${k.theme};vertical-align:middle;`,
                ),
            ),
        ),
    28: (k) =>
        TB(
            (k.s.showPhoto ? TR(TD(k.centered(k.photo(80)))) : '') +
                TR(
                    TD(
                        k.nameBlock('center', 'brand'),
                        k.s.showPhoto ? 'padding-top:10px;' : '',
                        ' align="center"',
                    ),
                ) +
                TR(TD(k.centered(k.hr(28, k.theme, 2)), 'padding-top:10px;')) +
                TR(
                    TD(
                        k.stack(10, k.iconLinks('center'), k.cta('center')),
                        'padding-top:12px;',
                        ' align="center"',
                    ),
                ),
        ),
    29: (k) =>
        TB(
            TR(
                k.s.showPhoto ? TD(k.photo(56), 'padding-right:14px;vertical-align:middle;') : '',
                TD(k.nameBlock('left', 'brand'), 'padding-right:18px;vertical-align:middle;'),
                TD(
                    k.row(16, k.iconLinks(), k.cta()),
                    `padding-left:18px;border-left:1px solid ${RULE};vertical-align:middle;`,
                ),
            ),
        ),
    30: (k) =>
        TB(
            TR(
                TD(
                    TB(
                        TR(
                            k.s.showPhoto
                                ? TD(k.photo(72), 'padding-right:16px;vertical-align:middle;')
                                : '',
                            TD(
                                k.stack(
                                    10,
                                    k.nameBlock('left', 'brand'),
                                    k.row(16, k.iconLinks(), k.cta()),
                                ),
                                'vertical-align:middle;',
                            ),
                        ),
                    ),
                    `background-color:${k.tint(0.93)};border-radius:12px;padding:16px 20px;`,
                    ` bgcolor="${k.tint(0.93)}"`,
                ),
            ),
        ),
    31: (k) =>
        TB(
            TR(
                k.photoCell('padding-right:20px;vertical-align:middle;'),
                TD(
                    TB(
                        TR(
                            TD(
                                k.stack(10, k.nameBlock('left', 'smallcaps'), k.contactsText()),
                                `padding:12px 0;border-top:3px double ${k.theme};border-bottom:3px double ${k.theme};`,
                            ),
                        ) +
                            (k.socials() || k.cta()
                                ? TR(TD(k.row(16, k.socials(), k.cta()), 'padding-top:12px;'))
                                : ''),
                    ),
                    'vertical-align:middle;',
                ),
            ),
        ),
    32: (k) =>
        TB(
            (k.s.showPhoto ? TR(TD(k.centered(k.photo(72)))) : '') +
                TR(
                    TD(
                        k.nameBlock('center', 'serif'),
                        k.s.showPhoto ? 'padding-top:10px;' : '',
                        ' align="center"',
                    ),
                ) +
                TR(TD(k.ornament(), 'padding-top:6px;', ' align="center"')) +
                TR(TD(k.contactsText('center'), 'padding-top:6px;', ' align="center"')) +
                (k.socials() || k.cta()
                    ? TR(
                          TD(
                              k.stack(10, k.socials('center'), k.cta('center')),
                              'padding-top:12px;',
                              ' align="center"',
                          ),
                      )
                    : ''),
        ),
    33: (k) =>
        TBS(
            TR(
                TD(
                    k.stack(12, k.centered(k.photo(80, k.onTheme)), k.nameBlock('center', 'dark')),
                    `background-color:${k.theme};border-radius:12px 0 0 12px;padding:20px;vertical-align:middle;`,
                    ` bgcolor="${k.theme}" align="center"`,
                ),
                TD(
                    k.stack(
                        12,
                        k.s.sloganPosition === 'name' ? k.slogan('left', 300) : '',
                        k.contacts(),
                        k.row(16, k.socials(), k.cta()),
                    ),
                    `border:1px solid ${RULE};border-left:0;border-radius:0 12px 12px 0;padding:18px 20px;vertical-align:middle;`,
                ),
            ),
        ),
    34: (k) =>
        k.box(
            TB(
                TR(
                    k.photoCell('padding-right:18px;vertical-align:top;'),
                    TD(
                        k.stack(
                            10,
                            k.nameBlock('left', 'serif'),
                            k.hr('fill', k.tint(0.6)),
                            k.contactsLabeled(),
                            k.row(16, k.socials(), k.cta()),
                        ),
                    ),
                ),
            ),
            `border:2px dashed ${k.tint(0.45)};border-radius:8px;padding:16px 20px;`,
            PAPER,
        ),
    35: (k) =>
        TB(
            TR(
                k.photoCell('padding-right:20px;vertical-align:middle;'),
                TD(
                    k.stack(
                        10,
                        k.stack(4, k.nameBlock('left', 'script'), k.hr(56, k.theme, 2)),
                        k.contactsText(),
                        k.row(16, k.socials(), k.cta()),
                    ),
                    'vertical-align:middle;',
                ),
            ),
        ),
    36: (k) =>
        k.box(
            TB(
                TR(
                    k.photoCell('padding-right:18px;vertical-align:middle;'),
                    TD(
                        k.stack(
                            10,
                            k.nameBlock('left', 'accent'),
                            k.contacts(),
                            k.row(16, k.socials(), k.cta()),
                        ),
                        'vertical-align:middle;',
                    ),
                ),
            ),
            `border:1px solid ${k.theme};border-radius:12px;padding:16px 20px;`,
            '#ffffff',
        ),
    37: (k) => k.stack(10, k.nameBlock(), k.contactsLines(), k.socials()),
};

const CENTERED: ReadonlySet<TemplateId> = new Set<TemplateId>([2, 24, 28, 32]);

export function buildSignature(state: SignatureState, origin: string) {
    const k = createKit(state, origin);
    const body = TEMPLATE_LAYOUTS[state.template](k);
    if (state.sloganPosition !== 'footer' || !k.slogan('left', 0)) return body;

    const align = CENTERED.has(state.template) ? 'center' : 'left';
    return TB(
        TR(TD(body, '', align === 'center' ? ' align="center"' : '')) +
            TR(TD(k.hr('fill'), 'padding-top:14px;')) +
            TR(
                TD(
                    k.slogan(align, 'line'),
                    'padding-top:10px;',
                    align === 'center' ? ' align="center"' : '',
                ),
            ),
    );
}

export function buildPlainText(state: SignatureState) {
    const f = state.fields;
    const slogan = f.slogan.trim().slice(0, SLOGAN_MAX_LENGTH);
    const identity = [
        [f.first, f.last].filter(Boolean).join(' '),
        f.title
            ? [f.title, f.dept].filter(Boolean).join(', ') + (f.company ? ` at ${f.company}` : '')
            : [f.dept, f.company].filter(Boolean).join(' | '),
        f.pronouns,
        state.sloganPosition === 'name' ? slogan : '',
    ];
    const contact = [
        [f.office, f.mobile].filter(Boolean).join(' | '),
        f.email,
        f.web && bareUrl(f.web),
        f.address,
        ...SOCIALS.filter((so) => f[so.key]).map((so) => `${so.label}: ${bareUrl(f[so.key])}`),
    ];
    const button = fullUrl(f.ctaUrl || f.web);
    const footer = [
        f.ctaText && button ? `${f.ctaText}: ${button}` : '',
        state.sloganPosition === 'footer' ? slogan : '',
    ];
    return [identity, contact, footer]
        .map((block) => block.filter(Boolean).join('\n'))
        .filter(Boolean)
        .join('\n\n');
}

const PROBE = readSignature({
    first: 'Ada "A" <b>',
    company: 'Ink & Co',
    companyUrl: 'javascript:alert(1)',
    mobile: '+1 (555) 010-0100',
    email: 'ada@example.com',
    x: 'https://www.x.com/ada/',
    color: '#ffff00',
    ctaText: 'Book a call',
});
console.assert(
    TEMPLATE_IDS.every((template) => {
        const html = buildSignature({ ...PROBE, template }, 'https://icons.test');
        return (
            html.includes('Ada &quot;A&quot; &lt;b&gt;') &&
            !/<b>|"javascript:|undefined|NaN|src="\/|Book a call/.test(html) &&
            html.includes('https://x.com/ada') === false &&
            html.split('<table').length === html.split('</table>').length
        );
    }),
    'every template escapes what is typed and links only to web, mail and phone addresses',
);
console.assert(
    buildSignature(
        {
            ...PROBE,
            fields: { ...PROBE.fields, office: '+15550101', mobile: '+15550102' },
            customIcons: { ...PROBE.customIcons, mobile: 'https://a.co/m.png' },
        },
        'https://icons.test',
    ).includes('https://a.co/m.png'),
    'the mobile number shows its own icon beside an office number',
);
console.assert(
    buildPlainText(PROBE) ===
        'Ada "A" <b>\nInk & Co\n\n+1 (555) 010-0100\nada@example.com\nX (Twitter): x.com/ada',
    'plain text lists the details without a button that leads nowhere',
);
