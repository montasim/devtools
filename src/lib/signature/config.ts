import SETTINGS from '@/data/tool-settings.json' with { type: 'json' };
import {
    CONTACT_ICON_KEYS,
    CONTACT_ICON_STYLES,
    SOCIAL_ICON_KEYS,
    SOCIAL_ICON_STYLES,
    isHexColor,
    type ContactIconStyle,
    type IconKey,
    type SocialIconStyle,
} from '@/lib/signature/icons';

export const SIGNATURE_TOOL = 'email-signature-generator';
export const SIGNATURE_ORIGIN = 'https://devtoolsn.vercel.app';
export const GMAIL_SIGNATURE_LIMIT = 10_000;
export const SLOGAN_MAX_LENGTH = 120;
export const DEFAULT_COLOR = '#2563eb';

export const SLOGAN_POSITIONS = { footer: 'Footer', name: 'Under name' } as const;
export const SLOGAN_STYLES = { italic: 'Italic', plain: 'Plain', accent: 'Accent' } as const;

export const FONTS = {
    arial: { name: 'Arial', stack: 'Arial,Helvetica,sans-serif' },
    helvetica: { name: 'Helvetica', stack: 'Helvetica,Arial,sans-serif' },
    verdana: { name: 'Verdana', stack: 'Verdana,Geneva,sans-serif' },
    tahoma: { name: 'Tahoma', stack: 'Tahoma,Geneva,sans-serif' },
    trebuchet: { name: 'Trebuchet MS', stack: "'Trebuchet MS',Arial,sans-serif" },
    georgia: { name: 'Georgia', stack: "Georgia,'Times New Roman',serif" },
    times: { name: 'Times New Roman', stack: "'Times New Roman',Times,serif" },
    courier: { name: 'Courier New', stack: "'Courier New',Courier,monospace" },
} as const;

export const SOCIALS = [
    { key: 'linkedin', label: 'LinkedIn', placeholder: 'linkedin.com/in/username' },
    { key: 'github', label: 'GitHub', placeholder: 'github.com/username' },
    { key: 'x', label: 'X (Twitter)', placeholder: 'x.com/username' },
    { key: 'facebook', label: 'Facebook', placeholder: 'facebook.com/username' },
    { key: 'instagram', label: 'Instagram', placeholder: 'instagram.com/username' },
    { key: 'youtube', label: 'YouTube', placeholder: 'youtube.com/@channel' },
    { key: 'whatsapp', label: 'WhatsApp', placeholder: 'wa.me/15550100' },
] as const;

export const SHAPES = {
    circle: { name: 'Circle', radius: '50%' },
    rounded: { name: 'Rounded', radius: '12px' },
    square: { name: 'Square', radius: '0' },
} as const;

export const PHOTO_SIZES = {
    s: { name: 'Small', px: 80 },
    m: { name: 'Medium', px: 96 },
    l: { name: 'Large', px: 112 },
} as const;

export const PHOTO_BORDERS = {
    none: { name: 'None', px: 0 },
    thin: { name: 'Thin', px: 1 },
    regular: { name: 'Regular', px: 2 },
    bold: { name: 'Bold', px: 3 },
} as const;

export const FONT_SIZES = {
    s: { name: 'Small', px: 12 },
    m: { name: 'Medium', px: 13 },
    l: { name: 'Large', px: 14 },
} as const;

export const TEMPLATE_STYLES = ['Clean', 'Minimal', 'Classic', 'Bold', 'Unique'] as const;
export type TemplateStyle = (typeof TEMPLATE_STYLES)[number];

export const TEMPLATES = {
    1: { name: 'Photo left', style: 'Clean' },
    2: { name: 'Centered', style: 'Clean' },
    3: { name: 'Three columns', style: 'Clean' },
    4: { name: 'Photo right', style: 'Clean' },
    5: { name: 'Header photo', style: 'Clean' },
    6: { name: 'Side divider', style: 'Clean' },
    7: { name: 'Accent rule', style: 'Clean' },
    8: { name: 'Two-column contacts', style: 'Clean' },
    9: { name: 'Stacked', style: 'Clean' },
    10: { name: 'Photo panel', style: 'Clean' },
    11: { name: 'Compact', style: 'Minimal' },
    12: { name: 'Name on top', style: 'Clean' },
    13: { name: 'Banner', style: 'Bold' },
    14: { name: 'Card', style: 'Bold' },
    15: { name: 'Minimal', style: 'Minimal' },
    16: { name: 'Elegant', style: 'Classic' },
    17: { name: 'Corporate', style: 'Classic' },
    18: { name: 'Ribbon', style: 'Bold' },
    19: { name: 'Classic', style: 'Classic' },
    20: { name: 'Monogram', style: 'Unique' },
    21: { name: 'Inline', style: 'Minimal' },
    22: { name: 'Split', style: 'Bold' },
    23: { name: 'Footer strip', style: 'Bold' },
    24: { name: 'Centered minimal', style: 'Minimal' },
    25: { name: 'Headline', style: 'Bold' },
    26: { name: 'Business card', style: 'Classic' },
    27: { name: 'Icon row', style: 'Unique' },
    28: { name: 'Centered icons', style: 'Unique' },
    29: { name: 'Icon strip', style: 'Minimal' },
    30: { name: 'Icon card', style: 'Bold' },
    31: { name: 'Double rule', style: 'Classic' },
    32: { name: 'Letterpress', style: 'Classic' },
    33: { name: 'Spotlight', style: 'Bold' },
    34: { name: 'Postcard', style: 'Unique' },
    35: { name: 'Signature', style: 'Unique' },
    36: { name: 'Outline card', style: 'Clean' },
    37: { name: 'Plain', style: 'Minimal' },
} as const satisfies Record<number, { name: string; style: TemplateStyle }>;
export type TemplateId = keyof typeof TEMPLATES;

export const TEMPLATE_IDS = (Object.keys(TEMPLATES).map(Number) as TemplateId[]).sort((a, b) =>
    TEMPLATES[a].name.localeCompare(TEMPLATES[b].name, 'en'),
);

const DETAIL_KEYS = [
    'first',
    'last',
    'title',
    'dept',
    'company',
    'companyUrl',
    'pronouns',
    'slogan',
    'office',
    'mobile',
    'email',
    'web',
    'address',
    'photo',
    'textColor',
    'linkColor',
    'ctaText',
    'ctaUrl',
    ...SOCIAL_ICON_KEYS,
] as const;

type SignatureFields = Record<(typeof DETAIL_KEYS)[number], string>;

export type SignatureState = {
    fields: SignatureFields;
    showPhoto: boolean;
    photoBorder: keyof typeof PHOTO_BORDERS;
    showIcons: boolean;
    color: string;
    contactIconStyle: ContactIconStyle;
    socialIconStyle: SocialIconStyle;
    sloganPosition: keyof typeof SLOGAN_POSITIONS;
    sloganStyle: keyof typeof SLOGAN_STYLES;
    customIcons: Record<IconKey, string>;
    template: TemplateId;
    shape: keyof typeof SHAPES;
    photoSize: keyof typeof PHOTO_SIZES;
    fontSize: keyof typeof FONT_SIZES;
    font: keyof typeof FONTS;
};

export type SignatureValues = Record<string, string | number | boolean>;

const FIELDS: { key: string; i?: string | number | boolean; c?: string[] }[] =
    SETTINGS[SIGNATURE_TOOL].f;

const START = Object.fromEntries(FIELDS.map((field) => [field.key, field.i ?? '']));

const nameOf = (choice: string | { name: string }) =>
    typeof choice === 'string' ? choice : choice.name;

export function readSignature(saved: SignatureValues): SignatureState {
    const text = (key: string) => String(saved[key] ?? START[key] ?? '').trim();
    const hex = (key: string) =>
        isHexColor(text(key)) ? text(key).toLowerCase() : String(START[key]);
    const pick = <Key extends string>(
        key: string,
        from: Record<Key, string | { name: string }>,
    ) => {
        const keys = Object.keys(from) as Key[];
        const find = (name: unknown) => keys.find((one) => nameOf(from[one]) === name);
        return find(text(key)) ?? find(START[key]) ?? (keys[0] as Key);
    };
    const fields = Object.fromEntries(
        DETAIL_KEYS.map((key) => [key, text(key)]),
    ) as SignatureFields;
    return {
        fields: { ...fields, textColor: hex('textColor'), linkColor: hex('linkColor') },
        showPhoto: fields.photo !== '',
        photoBorder: pick('photoBorder', PHOTO_BORDERS),
        showIcons: text('showIcons') !== 'false',
        color: hex('color'),
        contactIconStyle: pick('contactIconStyle', CONTACT_ICON_STYLES),
        socialIconStyle: pick('socialIconStyle', SOCIAL_ICON_STYLES),
        sloganPosition: pick('sloganPosition', SLOGAN_POSITIONS),
        sloganStyle: pick('sloganStyle', SLOGAN_STYLES),
        customIcons: Object.fromEntries(
            [...CONTACT_ICON_KEYS, ...SOCIAL_ICON_KEYS].map((key) => [key, text(`icon-${key}`)]),
        ) as Record<IconKey, string>,
        template: Number(
            pick('template', TEMPLATES as Record<string, { name: string }>),
        ) as TemplateId,
        shape: pick('shape', SHAPES),
        photoSize: pick('photoSize', PHOTO_SIZES),
        fontSize: pick('fontSize', FONT_SIZES),
        font: pick('font', FONTS),
    };
}

const WRITTEN = DETAIL_KEYS.filter(
    (key) => !['companyUrl', 'textColor', 'linkColor', 'ctaUrl'].includes(key),
);

export const isStarted = ({ fields }: SignatureState) => WRITTEN.some((key) => fields[key] !== '');

export const isStyled = (saved: SignatureValues) =>
    FIELDS.some(
        ({ key }) =>
            !WRITTEN.some((written) => written === key) &&
            saved[key] !== undefined &&
            saved[key] !== START[key],
    );

const SAMPLE: Partial<SignatureFields> = {
    first: 'Your',
    last: 'Name',
    title: 'Job title',
    company: 'Company',
    mobile: '+1 555 0100',
    email: 'you@example.com',
    web: 'example.com',
    linkedin: 'linkedin.com',
    x: 'x.com',
};

export const forThumbnail = (state: SignatureState, template: TemplateId): SignatureState => ({
    ...state,
    template,
    fields: isStarted(state) ? state.fields : { ...state.fields, ...SAMPLE },
});

const choicesOf = (key: string) => FIELDS.find((field) => field.key === key)?.c?.join('|');
const namesOf = (from: Record<string, string | { name: string }>) =>
    Object.values(from).map(nameOf).join('|');

console.assert(
    choicesOf('template') === TEMPLATE_IDS.map((id) => TEMPLATES[id].name).join('|') &&
        (
            [
                ['font', FONTS],
                ['fontSize', FONT_SIZES],
                ['shape', SHAPES],
                ['photoSize', PHOTO_SIZES],
                ['photoBorder', PHOTO_BORDERS],
                ['contactIconStyle', CONTACT_ICON_STYLES],
                ['socialIconStyle', SOCIAL_ICON_STYLES],
                ['sloganPosition', SLOGAN_POSITIONS],
                ['sloganStyle', SLOGAN_STYLES],
            ] as const
        ).every(([key, from]) => choicesOf(key) === namesOf(from)),
    'the signature settings offer what the builder draws',
);
console.assert(
    !isStarted(readSignature({})) &&
        isStarted(readSignature({ first: 'Ada' })) &&
        readSignature({ template: 'gone', color: 'red' }).color === DEFAULT_COLOR,
    'a signature starts empty and ignores settings it doesn’t know',
);
console.assert(
    !isStyled({}) &&
        !isStyled({ font: 'Arial', first: 'Ada' }) &&
        isStyled({ font: 'Georgia' }) &&
        isStyled({ template: 'Banner' }),
    'a changed style is shown even before any detail is typed',
);
