import type { DesignKind } from '@/lib/social-design';

export type SocialDesignSetup = {
    kind: DesignKind;
    preset?: string;
    needsPhoto: boolean;
    drop: string;
    guide: { steps: string[]; tip?: string };
};

const LOOK_STEPS = [
    'Pick a Font, set Text size and Text color, then Horizontal align and Vertical align place the text',
    'Text panel puts a Light or Dark box behind the text; on a Light panel, light text is written in dark so it stays readable',
    'Background is a Solid Color 1; a Gradient, Radial or Grain from Color 1 to Color 2 (Angle turns the gradient); Mesh, which blends Color 1 to Color 4; a pattern of Color 2 on Color 1 (Dots, Grid, Stripes, Diagonal, Checkers, Waves, Zigzag, Triangles or Circles); or Blurred, a soft copy of the photo',
    'With a photo, Fit picks Cover (fills the image, cropping the edges), Contain (shows all of it) or Stretch; Zoom, Photo left–right and Photo up–down move it, and Photo dim darkens it so text stands out',
];

const ROUND_STEP =
    'Round crop cuts the image into a circle with see-through corners (use PNG or WebP to keep them)';

const EXPORT_STEP =
    'Download it as PNG, JPEG or WebP at full size. The photo and the image stay on this device';

const poster = (preset: string, guides?: string): SocialDesignSetup => ({
    kind: 'poster',
    preset,
    needsPhoto: false,
    drop: `Add a photo, or start with just text. It’s sized for ${preset}.`,
    guide: {
        steps: [
            'Add a photo, or choose Start with text',
            'Type a Headline, a Subtitle and an optional Badge, and pick its Badge color (the badge text turns white or dark to stay readable); long text is made smaller to fit, and the status bar says so',
            ...LOOK_STEPS,
            ...(guides
                ? [`Show safe areas draws ${guides}. The lines aren’t in the download`]
                : []),
            ROUND_STEP,
            EXPORT_STEP,
        ],
        tip: 'Save keeps the text and settings in Library, not the photo.',
    },
});

export const SOCIAL_DESIGN_TOOLS: Record<string, SocialDesignSetup> = {
    'social-image-maker': {
        ...poster('Instagram post', 'what each platform covers'),
        preset: undefined,
        drop: 'Add a photo, or start with text. Pick the platform size in Size preset.',
    },
    'instagram-post': poster('Instagram post'),
    'instagram-story': poster(
        'Instagram story',
        'where Instagram shows the name and the reply box',
    ),
    'x-post': poster('X / Twitter post image'),
    'x-header': poster('X / Twitter header', 'where the profile picture covers the header'),
    'linkedin-post': poster('LinkedIn post'),
    'linkedin-banner': poster('LinkedIn banner', 'where the profile picture covers the banner'),
    'youtube-thumbnail': poster('YouTube thumbnail', 'where YouTube shows the video length'),
    'youtube-banner': poster('YouTube banner', 'the middle part that every device shows'),
    'open-graph-image': poster('Open Graph image'),
    'social-image-resizer': {
        kind: 'resize',
        needsPhoto: true,
        drop: 'The photo is fitted to the platform size you pick. JPG, PNG, WebP or GIF.',
        guide: {
            steps: [
                'Add the photo',
                'Pick the platform in Size preset',
                'Fit picks Cover (fills the size, cropping the edges), Contain (shows all of it, with the background around it) or Stretch',
                'Zoom, Photo left–right and Photo up–down choose the part that shows',
                'Behind a contained photo, Background is a Solid Color 1; a Gradient, Radial or Grain from Color 1 to Color 2 (Angle turns the gradient); Mesh, which blends Color 1 to Color 4; a pattern of Color 2 on Color 1 (Dots, Grid, Stripes, Diagonal, Checkers, Waves, Zigzag, Triangles or Circles); or Blurred, a soft copy of the photo',
                'Show safe areas draws what the platform covers. The lines aren’t in the download',
                ROUND_STEP,
                EXPORT_STEP,
            ],
        },
    },
    'profile-picture-maker': {
        kind: 'profile',
        preset: 'Profile picture maker',
        needsPhoto: true,
        drop: 'Your photo becomes an 800 × 800 profile picture. JPG, PNG, WebP or GIF.',
        guide: {
            steps: [
                'Add the photo',
                'Zoom, Photo left–right and Photo up–down frame your face; Fit picks Cover, Contain or Stretch',
                'Around a contained photo, Background is a Solid Color 1; a Gradient, Radial or Grain from Color 1 to Color 2 (Angle turns the gradient); Mesh, which blends Color 1 to Color 4; a pattern of Color 2 on Color 1 (Dots, Grid, Stripes, Diagonal, Checkers, Waves, Zigzag, Triangles or Circles); or Blurred, a soft copy of the photo',
                'Round crop cuts it into a circle with see-through corners (use PNG or WebP to keep them)',
                EXPORT_STEP,
            ],
        },
    },
    'meme-generator': {
        kind: 'meme',
        needsPhoto: true,
        drop: 'Top and bottom text go on your photo, at its own size. JPG, PNG, WebP or GIF.',
        guide: {
            steps: [
                'Add the photo',
                'Type the Top text and the Bottom text; long text is made smaller to fit',
                'Pick a Font, set Text size, Text color and Outline color, and choose a Horizontal align',
                'Uppercase writes the text in capitals',
                EXPORT_STEP,
            ],
            tip: 'photos larger than 4096 px on a side are made smaller.',
        },
    },
    'add-caption-to-image': {
        kind: 'caption',
        needsPhoto: true,
        drop: 'A caption bar is added above or below your photo. JPG, PNG, WebP or GIF.',
        guide: {
            steps: [
                'Add the photo',
                'Type the Caption; the bar grows to fit every line',
                'Caption position puts the bar at the Top or the Bottom',
                'Pick a Font, set Text size, Text color and Caption fill, and choose a Horizontal align',
                'Uppercase writes the caption in capitals',
                EXPORT_STEP,
            ],
        },
    },
};
