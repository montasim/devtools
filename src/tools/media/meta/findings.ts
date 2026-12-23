import { byteLabel } from '@/lib/text-counts';

export { crc32 } from '@/lib/zip';

export type FindingKind =
    'ai' | 'location' | 'camera' | 'provenance' | 'text' | 'color-profile' | 'other';

export type MetadataFinding = {
    kind: FindingKind;
    label: string;
    detail: string;
    raw?: string;
    source: string;
    removable: boolean;
};

const SUMMARY = 160;
const summary = (value: string) => {
    const line = value.replace(/\s+/g, ' ').trim();
    return line.length > SUMMARY ? `${line.slice(0, SUMMARY)}…` : line;
};

export class Findings {
    readonly items: MetadataFinding[] = [];

    add(finding: Omit<MetadataFinding, 'removable'>, removable = true) {
        this.items.push({ ...finding, removable });
    }

    addText(
        label: string,
        value: string,
        source: string,
        kind: FindingKind = 'text',
        removable = true,
    ) {
        this.add({ kind, label, detail: summary(value) || '(empty)', source }, removable);
    }
}

const XMP_FIELDS: [string, string, FindingKind][] = [
    ['xmp:CreatorTool', 'Software', 'other'],
    ['xmp:CreateDate', 'Creation date', 'camera'],
    ['dc:title', 'Title', 'text'],
    ['dc:description', 'Description', 'text'],
    ['dc:creator', 'Author', 'provenance'],
    ['dc:rights', 'Copyright', 'provenance'],
    ['tiff:Make', 'Camera make', 'camera'],
    ['tiff:Model', 'Camera model', 'camera'],
    ['photoshop:City', 'City', 'location'],
    ['photoshop:Country', 'Country', 'location'],
    ['exif:GPSLatitude', 'GPS latitude', 'location'],
    ['exif:GPSLongitude', 'GPS longitude', 'location'],
    ['Iptc4xmpExt:DigitalSourceType', 'Digital source type', 'provenance'],
];

const xmpValue = (xml: string, name: string) =>
    (
        new RegExp(`${name}\\s*=\\s*"([^"]*)"`).exec(xml)?.[1] ??
        new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`).exec(xml)?.[1]
    )
        ?.replace(/<[^>]+>/g, ' ')
        .trim();

export function readXmp(xml: string, out: Findings, source: string) {
    for (const [name, label, kind] of XMP_FIELDS) {
        const value = xmpValue(xml, name);
        if (value) out.addText(label, value, source, kind);
    }
    out.add({
        kind: 'other',
        label: 'XMP packet',
        detail: `XML metadata, ${byteLabel(xml.length)}`,
        source,
    });
}

export function readC2pa(data: Uint8Array, out: Findings, source: string) {
    out.add({
        kind: 'provenance',
        label: 'Content Credentials (C2PA)',
        detail: `How the video was made, ${byteLabel(data.length)}`,
        source,
    });
}
