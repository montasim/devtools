import type { HistorySeed } from '@/lib/tool-history';

export type SocialDesignTool = {
    history?: HistorySeed[];
    drop?: { title: string; detail: string; action: string };
    heading: string;
    text: string;
    platform: string;
    pixels: string;
    note: string;
};

export const SOCIAL_DESIGN_TOOLS: Record<string, SocialDesignTool> = {
    'social-profile-picture': {
        drop: {
            title: 'Add a photo to start',
            detail: 'The background is removed on this device. JPG, PNG, WebP up to 30 MB.',
            action: 'Choose photo',
        },
        history: [
            { label: 'Open portrait.jpg', kind: 'open', minutesAgo: 35 },
            { label: 'Remove background', kind: 'ai', minutesAgo: 34 },
            { label: 'Round crop', kind: 'setting', minutesAgo: 30 },
            { label: 'Export PNG', kind: 'export', minutesAgo: 28 },
        ],
        heading: '',
        text: '',
        platform: 'Profile picture',
        pixels: '800 × 800',
        note: 'Background removed',
    },
    'social-youtube-thumbnail': {
        drop: {
            title: 'Add a photo to start',
            detail: 'The background is removed on this device. JPG, PNG, WebP up to 30 MB.',
            action: 'Choose photo',
        },
        history: [
            { label: 'Open selfie.jpg', kind: 'open', minutesAgo: 60 },
            { label: 'Remove background', kind: 'ai', minutesAgo: 58 },
            { label: 'Add the headline', kind: 'edit', minutesAgo: 50 },
            { label: 'Export PNG', kind: 'export', minutesAgo: 45 },
        ],
        heading: 'I tried it for 30 days',
        text: 'Here’s what happened',
        platform: 'YouTube thumbnail',
        pixels: '1280 × 720',
        note: 'Safe area shown',
    },
    'social-image-maker': {
        history: [
            { label: 'Instagram post 1080 × 1080', kind: 'setting', minutesAgo: 80 },
            { label: 'Open team.jpg', kind: 'open', minutesAgo: 79 },
            { label: 'Remove background', kind: 'ai', minutesAgo: 78 },
            { label: 'Add the headline', kind: 'edit', minutesAgo: 70 },
            { label: 'Export PNG', kind: 'export', minutesAgo: 66 },
        ],
        heading: 'Big news',
        text: 'Spring sale starts Monday',
        platform: 'Instagram post',
        pixels: '1080 × 1080',
        note: 'Safe area shown',
    },
    'social-meme': {
        drop: {
            title: 'Add a photo for the meme',
            detail: 'The background is removed on this device. JPG, PNG, WebP up to 30 MB.',
            action: 'Choose photo',
        },
        history: [
            { label: 'Open build.png', kind: 'open', minutesAgo: 12 },
            { label: 'Add top and bottom text', kind: 'edit', minutesAgo: 10 },
            { label: 'Export PNG', kind: 'export', minutesAgo: 9 },
        ],
        heading: 'WHEN THE BUILD PASSES',
        text: 'ON THE FIRST TRY',
        platform: 'Meme',
        pixels: '1080 × 1080',
        note: 'Top and bottom text',
    },
    'social-caption-image': {
        drop: {
            title: 'Add a photo to caption',
            detail: 'The background is removed on this device. JPG, PNG, WebP up to 30 MB.',
            action: 'Choose photo',
        },
        history: [
            { label: 'Open harbour.jpg', kind: 'open', minutesAgo: 22 },
            { label: 'Add the caption', kind: 'edit', minutesAgo: 20 },
            { label: 'Export JPEG', kind: 'export', minutesAgo: 18 },
        ],
        heading: 'Sunrise over the harbour, 6:12 am',
        text: '',
        platform: 'Captioned image',
        pixels: '1080 × 1350',
        note: 'Caption at the bottom',
    },
    'social-image-resizer': {
        drop: {
            title: 'Add a photo to resize',
            detail: 'Pick a platform size, then place the photo. JPG, PNG, WebP up to 30 MB.',
            action: 'Choose photo',
        },
        history: [
            { label: 'Open beach.jpg', kind: 'open', minutesAgo: 40 },
            { label: 'Size for Instagram story', kind: 'setting', minutesAgo: 38 },
            { label: 'Export JPEG', kind: 'export', minutesAgo: 35 },
        ],
        heading: '',
        text: '',
        platform: 'Instagram post',
        pixels: '1080 × 1080',
        note: 'Safe area shown',
    },
    'social-instagram-post': {
        heading: 'New menu is live',
        text: 'Order from 11 am',
        platform: 'Instagram post',
        pixels: '1080 × 1350',
        note: 'Safe area shown',
    },
    'social-instagram-story': {
        heading: 'Swipe up',
        text: 'Tickets on sale now',
        platform: 'Instagram story',
        pixels: '1080 × 1920',
        note: 'Safe area shown',
    },
    'social-x-post': {
        heading: 'We just shipped v2',
        text: 'Faster, lighter, yours',
        platform: 'X post',
        pixels: '1600 × 900',
        note: 'Safe area shown',
    },
    'social-x-header': {
        heading: 'Northwind Studio',
        text: 'Design · Code · Coffee',
        platform: 'X header',
        pixels: '1500 × 500',
        note: 'Safe area shown',
    },
    'social-linkedin-post': {
        heading: 'We are hiring',
        text: 'Senior designer · Vienna',
        platform: 'LinkedIn post',
        pixels: '1200 × 1200',
        note: 'Safe area shown',
    },
    'social-linkedin-banner': {
        heading: 'Northwind Studio',
        text: 'Product design for small teams',
        platform: 'LinkedIn banner',
        pixels: '1584 × 396',
        note: 'Safe area shown',
    },
    'social-youtube-banner': {
        heading: 'Weekly builds',
        text: 'New video every Friday',
        platform: 'YouTube banner',
        pixels: '2560 × 1440',
        note: 'Safe area shown',
    },
    'social-open-graph': {
        heading: 'How we rebuilt our tools',
        text: 'northwind.io/blog',
        platform: 'Open Graph image',
        pixels: '1200 × 630',
        note: 'Safe area shown',
    },
};
