export interface Preset {
    label: string;
    width: number;
    height: number;
    safe?: readonly [x: number, y: number, width: number, height: number];
    avatar?: readonly [x: number, y: number, size: number];
}

/** Sizes listed in the reference catalog. Safe areas are shown as editing guides only. */
export const SOCIAL_PRESETS = {
    'instagram-post': { label: 'Instagram post', width: 1080, height: 1080 },
    'instagram-story': {
        label: 'Instagram story',
        width: 1080,
        height: 1920,
        safe: [60, 250, 960, 1420],
    },
    'x-post': { label: 'X / Twitter post image', width: 1600, height: 900 },
    'x-header': {
        label: 'X / Twitter header',
        width: 1500,
        height: 500,
        safe: [0, 60, 1500, 380],
        avatar: [42, 300, 240],
    },
    'linkedin-post': { label: 'LinkedIn post', width: 1200, height: 627 },
    'linkedin-banner': {
        label: 'LinkedIn banner',
        width: 1584,
        height: 396,
        avatar: [38, 222, 250],
    },
    'youtube-thumbnail': { label: 'YouTube thumbnail', width: 1280, height: 720 },
    'youtube-banner': {
        label: 'YouTube banner',
        width: 2560,
        height: 1440,
        safe: [507, 508, 1546, 423],
    },
    'open-graph': { label: 'Open Graph image', width: 1200, height: 630 },
    'profile-picture': { label: 'Profile picture maker', width: 800, height: 800 },
    'instagram-portrait': { label: 'Instagram portrait', width: 1080, height: 1350 },
    'tiktok-cover': {
        label: 'TikTok cover',
        width: 1080,
        height: 1920,
        safe: [72, 250, 836, 1330],
    },
    'facebook-post': { label: 'Facebook post', width: 1200, height: 630 },
    'pinterest-pin': { label: 'Pinterest pin', width: 1000, height: 1500 },
} as const satisfies Record<string, Preset>;
export type PresetId = keyof typeof SOCIAL_PRESETS;
export const PRESET_IDS = Object.keys(SOCIAL_PRESETS) as PresetId[];

const image = {
    'image-maker': {
        label: 'Social image maker',
        description: 'Compose post images with photos, backgrounds, headlines and safe area guides',
    },
    'image-resizer': {
        label: 'Social image resizer',
        description: 'Fit a photo to a platform preset with crop, padding and safe area guides',
    },
    'instagram-post': {
        label: 'Instagram post',
        description: 'Create a 1080 × 1080 square Instagram post',
    },
    'instagram-story': {
        label: 'Instagram story',
        description: 'Create a 1080 × 1920 story or Reel cover with safe areas',
    },
    'x-post': {
        label: 'X / Twitter post image',
        description: 'Create a 1600 × 900 image for the X feed',
    },
    'x-header': {
        label: 'X / Twitter header',
        description: 'Create a 1500 × 500 profile header with an avatar overlap guide',
    },
    'linkedin-post': {
        label: 'LinkedIn post',
        description: 'Create a 1200 × 627 post image or article cover',
    },
    'linkedin-banner': {
        label: 'LinkedIn banner',
        description: 'Create a 1584 × 396 profile banner with an avatar guide',
    },
    'youtube-thumbnail': {
        label: 'YouTube thumbnail',
        description: 'Create a 1280 × 720 video thumbnail with readable text',
    },
    'youtube-banner': {
        label: 'YouTube banner',
        description: 'Create 2560 × 1440 channel art with device crop guides',
    },
    'open-graph': {
        label: 'Open Graph image',
        description: 'Create a 1200 × 630 link preview image',
    },
    'profile-picture': {
        label: 'Profile picture maker',
        description: 'Crop a photo to a square avatar or a transparent round avatar',
    },
    meme: { label: 'Meme generator', description: 'Add outlined top and bottom text to an image' },
    'caption-image': {
        label: 'Add caption to image',
        description: 'Place a caption bar above or below a local photo',
    },
} as const;
export const SOCIAL_IMAGE_SPECS = image;
export type SocialImageSlug = keyof typeof image;

export const SOCIAL_TEXT_SPECS = {
    'character-counter': {
        label: 'Social character counter',
        description: 'Count text against limits for social posts, SEO and SMS',
    },
    caption: {
        label: 'Caption formatter',
        description: 'Preserve blank lines and tidy hashtags in a social caption',
    },
    'line-breaks': {
        label: 'Line break formatter',
        description: 'Keep blank lines in Instagram and LinkedIn posts',
    },
    hashtags: {
        label: 'Hashtag formatter',
        description: 'Turn words and phrases into unique hashtags',
    },
    thread: {
        label: 'Thread splitter',
        description: 'Split text into numbered posts for X, Threads, Bluesky and Mastodon',
    },
    'url-cleaner': {
        label: 'URL cleaner',
        description: 'Remove common tracking parameters from links without visiting them',
    },
    utm: {
        label: 'UTM link builder',
        description: 'Build campaign links with UTM source, medium, campaign, term and content',
    },
} as const;
export type SocialTextSlug = keyof typeof SOCIAL_TEXT_SPECS;
export const SOCIAL_TEXT_SLUGS = Object.keys(SOCIAL_TEXT_SPECS) as SocialTextSlug[];
export const SOCIAL_IMAGE_SLUGS = Object.keys(image) as SocialImageSlug[];
export type SocialSlug = SocialImageSlug | SocialTextSlug;
export type SocialTaskId = `social-${SocialSlug}`;
export const SOCIAL_TASK_IDS = [...SOCIAL_IMAGE_SLUGS, ...SOCIAL_TEXT_SLUGS].map(
    (slug) => ('social-' + slug) as SocialTaskId,
);
export const SOCIAL_SPECS = { ...image, ...SOCIAL_TEXT_SPECS };
export const isSocialTask = (task: string): task is SocialTaskId =>
    task.startsWith('social-') && Object.hasOwn(SOCIAL_SPECS, task.slice(7));
export const socialSlug = (task: SocialTaskId) => task.slice(7) as SocialSlug;
export const isSocialImage = (slug: SocialSlug): slug is SocialImageSlug =>
    Object.hasOwn(image, slug);
export const requiresPhoto = (slug: SocialImageSlug) =>
    ['image-resizer', 'profile-picture', 'meme', 'caption-image'].includes(slug);
