import { contrastRatio } from '@/lib/contrast';

export const CONTACT_ICON_KEYS = ['phone', 'mobile', 'email', 'web', 'location'] as const;
export const SOCIAL_ICON_KEYS = [
    'linkedin',
    'github',
    'x',
    'facebook',
    'instagram',
    'youtube',
    'whatsapp',
] as const;
export type ContactIconKey = (typeof CONTACT_ICON_KEYS)[number];
export type SocialIconKey = (typeof SOCIAL_ICON_KEYS)[number];
export type IconKey = ContactIconKey | SocialIconKey;

export const CONTACT_ICON_STYLES = {
    soft: 'Soft circle',
    solid: 'Solid circle',
    outline: 'Outline',
} as const;
export const SOCIAL_ICON_STYLES = {
    solid: 'Solid circle',
    soft: 'Soft circle',
    outline: 'Outline',
    brand: 'Brand colors',
} as const;
export type ContactIconStyle = keyof typeof CONTACT_ICON_STYLES;
export type SocialIconStyle = keyof typeof SOCIAL_ICON_STYLES;
export type IconStyle = ContactIconStyle | SocialIconStyle;

export const BRAND_COLORS: Record<SocialIconKey, string> = {
    linkedin: '#0a66c2',
    github: '#181717',
    x: '#000000',
    facebook: '#1877f2',
    instagram: '#e4405f',
    youtube: '#ff0000',
    whatsapp: '#25d366',
};

export const isContactIcon = (key: IconKey): key is ContactIconKey =>
    (CONTACT_ICON_KEYS as readonly string[]).includes(key);

export const isHexColor = (v: string) => /^#[0-9a-f]{6}$/i.test(v);

export const ICON_VERSIONS = ['v1', 'v2'] as const;
export const ICON_VERSION = 'v2';

export function iconPath(style: IconStyle, color: string, key: IconKey) {
    const c = style === 'brand' ? 'brand' : color.replace('#', '').toLowerCase();
    return `/api/icon/${ICON_VERSION}/${style}/${c}/${key}.png`;
}

export const inkOn = (color: string) =>
    contrastRatio('#ffffff', color) >= 3 ? '#ffffff' : '#1f2937';

console.assert(
    inkOn('#2563eb') === '#ffffff' && inkOn('#ffff00') === '#1f2937',
    'text on the theme color stays readable',
);
