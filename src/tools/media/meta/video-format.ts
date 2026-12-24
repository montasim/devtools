import type { FindingKind, MetadataFinding } from '@/tools/media/meta/findings';
import type { Patch } from '@/tools/media/meta/byte-source';

export type VideoFormat = 'mp4' | 'mov' | 'm4v' | '3gp' | 'mkv' | 'webm';

export interface VideoCleanOptions {
    clearDates: boolean;
    removeMetadataTracks: boolean;
    keepFonts: boolean;
}

export const DEFAULT_VIDEO_OPTIONS: VideoCleanOptions = {
    clearDates: true,
    removeMetadataTracks: true,
    keepFonts: true,
};

export interface ScanResult {
    format: VideoFormat;
    findings: MetadataFinding[];
    patches: Patch[];
    warnings: string[];
}

export class VideoError extends Error {}

export const MAX_VIDEO_BYTES = 2 * 1024 ** 3;

export const VIDEO_FORMAT_LABELS: Record<VideoFormat, string> = {
    mp4: 'MP4',
    mov: 'MOV',
    m4v: 'M4V',
    '3gp': '3GP',
    mkv: 'MKV',
    webm: 'WebM',
};

export const VIDEO_MIME: Record<VideoFormat, string> = {
    mp4: 'video/mp4',
    mov: 'video/quicktime',
    m4v: 'video/x-m4v',
    '3gp': 'video/3gpp',
    mkv: 'video/x-matroska',
    webm: 'video/webm',
};

export const VIDEO_ACCEPT =
    'video/mp4,video/quicktime,video/x-m4v,video/3gpp,video/3gpp2,video/x-matroska,video/webm,.mp4,.mov,.qt,.m4v,.3gp,.3g2,.mkv,.webm';

const NAMED_KEYS: Record<string, [string, FindingKind]> = {
    title: ['Title', 'text'],
    comment: ['Comment', 'text'],
    description: ['Description', 'text'],
    location: ['GPS position', 'location'],
    'location.iso6709': ['GPS position', 'location'],
    'location.name': ['Location name', 'location'],
    make: ['Camera make', 'camera'],
    model: ['Camera model', 'camera'],
    software: ['Software', 'other'],
    encoder: ['Encoder', 'other'],
    creationdate: ['Creation date', 'camera'],
    creation_time: ['Creation date', 'camera'],
    date: ['Creation date', 'camera'],
    author: ['Author', 'provenance'],
    artist: ['Artist', 'provenance'],
    copyright: ['Copyright', 'provenance'],
    'content.identifier': ['Content identifier', 'other'],
    'com.android.version': ['Android version', 'camera'],
    'com.android.capture.fps': ['Capture frame rate', 'camera'],
};

export const namedKey = (key: string): [string, FindingKind] | undefined =>
    NAMED_KEYS[
        key
            .toLowerCase()
            .replace(/^com\.apple\.quicktime\./, '')
            .replace(/-[a-z]{3}$/, '')
    ];

export function iso6709(text: string): string {
    const match = /^([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/.exec(text.trim());
    return match ? `${Number(match[1])}, ${Number(match[2])}` : text;
}

const KNOWN_EXTENSIONS = new Set(['mp4', 'mov', 'qt', 'm4v', '3gp', '3g2', 'mkv', 'webm']);

export function cleanVideoName(name: string, format: VideoFormat): string {
    const dot = name.lastIndexOf('.');
    const base = (dot > 0 ? name.slice(0, dot) : name) || 'video';
    const ext = dot > 0 ? name.slice(dot + 1) : '';
    return `${base}-clean.${KNOWN_EXTENSIONS.has(ext.toLowerCase()) ? ext : format}`;
}
