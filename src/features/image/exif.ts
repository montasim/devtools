import { formatOf, webpExif } from './metadata';

/**
 * Reading a picture's metadata (Exif, GPS, XMP, IPTC) with exifr, loaded on first use. WebP isn't
 * one of exifr's formats, so its Exif block is handed over as TIFF bytes.
 */

export interface TagRow {
    label: string;
    value: string;
}
export interface Metadata {
    /** The tags people look for first: camera, lens, date, exposure, place, software. */
    summary: TagRow[];
    gps: { lat: number; lon: number } | null;
    /** Every tag, by name. */
    all: TagRow[];
}

type Tags = Record<string, unknown>;

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);

export function valueText(v: unknown): string {
    if (v instanceof Date)
        return Number.isNaN(v.getTime()) ? '' : v.toISOString().replace('.000Z', 'Z');
    if (v instanceof Uint8Array || v instanceof ArrayBuffer)
        return `${(v as Uint8Array).byteLength} bytes of data`;
    if (Array.isArray(v)) return v.map(valueText).join(', ');
    if (v && typeof v === 'object') return JSON.stringify(v);
    if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(+v.toFixed(6));
    return String(v ?? '');
}

function exposure(seconds: number) {
    return seconds >= 1 ? `${+seconds.toFixed(1)} s` : `1/${Math.round(1 / seconds)} s`;
}

/** The summary rows and the full list, from exifr's merged, translated output. */
export function describeTags(tags: Tags): Metadata {
    const summary: TagRow[] = [];
    const add = (label: string, value: string | null) => value && summary.push({ label, value });
    const make = text(tags.Make);
    const model = text(tags.Model);
    add('Camera', model && make && !model.startsWith(make) ? `${make} ${model}` : (model ?? make));
    add('Lens', text(tags.LensModel) ?? text(tags.LensMake));
    const taken = tags.DateTimeOriginal ?? tags.CreateDate ?? tags.ModifyDate;
    add('Taken', taken ? valueText(taken) : null);
    const parts = [
        num(tags.ExposureTime) && exposure(num(tags.ExposureTime)!),
        num(tags.FNumber) && `f/${+num(tags.FNumber)!.toFixed(1)}`,
        num(tags.ISO) && `ISO ${num(tags.ISO)}`,
        num(tags.FocalLength) && `${+num(tags.FocalLength)!.toFixed(1)} mm`,
    ].filter(Boolean);
    add('Exposure', parts.length ? parts.join(' · ') : null);
    const lat = num(tags.latitude);
    const lon = num(tags.longitude);
    const gps = lat != null && lon != null ? { lat, lon } : null;
    add('Location', gps && `${gps.lat.toFixed(6)}, ${gps.lon.toFixed(6)}`);
    add('Software', text(tags.Software));
    add('Author', text(tags.Artist) ?? text(tags.creator) ?? text(tags.Byline));
    add('Copyright', text(tags.Copyright) ?? text(tags.rights));
    const all = Object.entries(tags)
        .filter(([k, v]) => v != null && v !== '' && k !== 'latitude' && k !== 'longitude')
        .map(([label, v]) => ({ label, value: valueText(v) }))
        .filter((r) => r.value)
        .sort((a, b) => a.label.localeCompare(b.label));
    return { summary, gps, all };
}

/** Read the metadata of a picture's bytes. Null when it has none. */
export async function readMetadata(bytes: Uint8Array): Promise<Metadata | null> {
    const { default: exifr } = await import('exifr');
    const input = formatOf(bytes) === 'webp' ? webpExif(bytes) : bytes;
    if (!input) return null;
    let tags: Tags | undefined;
    try {
        tags = await exifr.parse(input, {
            tiff: true,
            exif: true,
            gps: true,
            xmp: true,
            iptc: true,
            icc: false,
            interop: false,
            makerNote: false,
            userComment: true,
            mergeOutput: true,
            translateKeys: true,
            translateValues: true,
            reviveValues: true,
        });
    } catch {
        // A format exifr can't read (GIF, BMP…): there is nothing it can show
        return null;
    }
    if (!tags || !Object.keys(tags).length) return null;
    return describeTags(tags);
}

/** A map link for the place a photo was taken (opened only when clicked). */
export const mapLink = ({ lat, lon }: { lat: number; lon: number }) =>
    `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`;
