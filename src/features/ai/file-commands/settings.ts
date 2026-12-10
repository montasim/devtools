/**
 * The model-free setup: plain code fills an action's settings from the request, reading only the
 * action's own schema (labels, choices, ranges), and splits multi-step requests into steps.
 * Only type imports here, so scripts/check-model-bench.mjs can run it in Node.
 */
import type { Action, Param } from './actions';

/** Setting values by key, as the tool's page takes them. */
export type Args = Record<string, string | number>;

const COLOR_HEX: Record<string, string> = {
    white: '#ffffff',
    black: '#000000',
    red: '#ff0000',
    green: '#008000',
    blue: '#0000ff',
    yellow: '#ffff00',
    orange: '#ffa500',
    gray: '#808080',
    grey: '#808080',
    purple: '#800080',
    pink: '#ffc0cb',
};
// Other ways people write a choice. General words for these settings, not taken from the tests.
const CHOICE_SYNONYMS: Record<string, string[]> = {
    jpeg: ['jpg'],
    '1:1': ['square'],
    'black & white': ['black and white', 'b&w', 'b/w'],
    grayscale: ['greyscale', 'gray scale', 'grey scale'],
};
const UNITS: [RegExp, string][] = [
    [/^(%|percent)/, '%'],
    [/^(px|pixels?)\b/, 'px'],
    [/^(°|degrees?\b|deg\b)/, 'deg'],
    [/^(pt|points?)\b/, 'pt'],
    [/^dpi\b/, 'dpi'],
    [/^(ms|milliseconds?)\b/, 'ms'],
    [/^(s|secs?|seconds?)\b/, 's'],
    [/^(wide|width)\b/, 'width'],
    [/^(tall|high|height)\b/, 'height'],
];
const paramUnit = (p: Param) => {
    const d = p.description;
    if (d.includes('(%)')) return '%';
    if (d.includes('(px')) return 'px';
    if (d.includes('(°)')) return 'deg';
    if (d.includes('(pt)')) return 'pt';
    if (d.includes('DPI')) return 'dpi';
    if (d.includes('(ms)')) return 'ms';
    if (d.includes('seconds')) return 's';
    return '';
};
const STOP = new Set(
    'the a an of to in on at for and or with by use keep across image images photo animation e g'.split(
        ' ',
    ),
);
/** Words that name a setting: its label without units and filler, plus its key split up. */
const labelWords = (key: string, p: Param) =>
    [
        ...p.description
            .replace(/\(.*?\)/g, ' ')
            .toLowerCase()
            .split(/[^a-z]+/),
        ...key
            .replace(/([A-Z])/g, ' $1')
            .toLowerCase()
            .split(' '),
    ].filter((w) => w.length > 1 && !STOP.has(w));
/** Same word, allowing endings: horizontal ~ horizontally, repeat ~ repeating, highlight ~ highlights. */
const stem = (w: string) => w.replace(/s$/, '').slice(0, 5);
const words = (s: string) => s.toLowerCase().match(/[a-z]+/g) ?? [];
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const norm = (s: string) => s.toLowerCase().replace(/[-_]/g, ' ');

const isHex = (p: Param) => p.description.includes('(hex)');
const isRange = (p: Param) => p.type === 'string' && !p.enum && p.description.startsWith('Pages');
const isDate = (p: Param) => p.description.includes('YYYY-MM-DD');
const isToggle = (p: Param) => !!p.enum && p.enum.length === 2 && p.enum.includes('On');
const isFreeText = (p: Param) =>
    p.type === 'string' && !p.enum && !isHex(p) && !isRange(p) && !isDate(p);

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const NEGATION = /\b(no|not|don'?t|doesn'?t|isn'?t|won'?t|without|never|stop)\b[^.,]{0,20}$/;
const COUNTER = /counter[\s-]?clockwise|anti[\s-]?clockwise|to the left/;
// "with" only leads to a value that starts like a name ("with © Jane Doe", not "with boxes")
const TEXT_LEAD =
    /\b(saying|says|that says|reading|reads|with the text|the text|the words|the caption|caption|text|with)\s+/g;
const CONNECTOR = /\s(to|as|:|=|of|saying|reading|titled|called|named|like)\s+$/;
const TEXT_END =
    /(?:^|\s+)(?:at|in|on|to|onto|over|across|for|and|pls|please)\b|[,;!?]|\.(?:\s|$)|$/;
const NOT_A_VALUE =
    /^(this|these|those|it|them|the|a|an|my|each|every|all|to|on|at|in|with|like|starting|by|from)\b|^\d/i;
const NAME_LIKE = /^[^a-z\d]/;

/** Equal, or one letter added, dropped, changed or swapped with its neighbour (words of 5+ letters). */
function closeWord(a: string, b: string) {
    if (a === b) return true;
    if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (a[i] === b[i]) i++;
    const [ra, rb] = [a.slice(i), b.slice(i)];
    return (
        ra.slice(1) === rb.slice(1) ||
        ra.slice(1) === rb ||
        ra === rb.slice(1) ||
        (ra[0] === rb[1] && ra[1] === rb[0] && ra.slice(2) === rb.slice(2))
    );
}
const CAPS_SKIP = new Set([
    'PDF',
    'PNG',
    'JPG',
    'JPEG',
    'GIF',
    'DPI',
    'SVG',
    'AVIF',
    'MB',
    'KB',
    'ICO',
    'HEIC',
    'RGB',
    'CMYK',
]);

/**
 * The settings a request states for one action. Only what the text says is set; every other
 * setting keeps the action's default. Each piece of text fills at most one setting.
 */
export function fillSettings(text: string, action: Action): Args {
    const props = Object.entries(action.parameters.properties);
    const args: Args = {};
    const lower = text.toLowerCase();
    // Consumed spans become spaces, so a number inside a quote or a range isn't read twice
    let free = lower;
    const take = (start: number, end: number) =>
        (free = free.slice(0, start) + ' '.repeat(end - start) + free.slice(end));
    const open = (keep: (p: Param) => boolean) => props.filter(([k, p]) => !(k in args) && keep(p));
    /** Is any of the setting's words within a few words before (or after) index i? */
    const near = (key: string, p: Param, start: number, end: number) => {
        const before = words(lower.slice(Math.max(0, start - 40), start)).slice(-4);
        const after = words(lower.slice(end, end + 30)).slice(0, 4);
        const names = labelWords(key, p).map(stem);
        return [...before, ...after].some((w) => names.includes(stem(w)));
    };

    // Dates
    for (const [k] of open(isDate)) {
        const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(lower);
        const named =
            /\b([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/.exec(lower) ??
            /\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})\b/.exec(lower);
        if (iso) {
            args[k] = iso[0];
            take(iso.index, iso.index + iso[0].length);
        } else if (named) {
            const [m, d] = /\d/.test(named[1]) ? [named[2], named[1]] : [named[1], named[2]];
            const month = MONTHS.indexOf(m) + 1;
            if (month) {
                args[k] = `${named[3]}-${String(month).padStart(2, '0')}-${d.padStart(2, '0')}`;
                take(named.index, named.index + named[0].length);
            }
        }
    }

    // Quoted text goes to free-text settings, by the setting named before it, else in order
    const quotes = [...text.matchAll(/(^|[\s(:=])(['"“‘])(.+?)(['"”’])(?=$|[\s,.;:!?)])/g)].map(
        (m) => ({ value: m[3], start: m.index + m[1].length, end: m.index + m[0].length }),
    );
    for (const q of quotes) {
        const fields = open(isFreeText);
        const hit = fields.find(([k, p]) => near(k, p, q.start, q.start)) ?? fields[0];
        if (!hit) break;
        args[hit[0]] = q.value;
        take(q.start, q.end);
    }

    // Colours: hex codes, then colour names, by the setting named nearby, else in order
    const colors = [
        ...[...free.matchAll(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/g)].map((m) => ({
            value: m[0],
            start: m.index,
            end: m.index + m[0].length,
        })),
    ];
    const colorNames = new RegExp(String.raw`\b(${Object.keys(COLOR_HEX).join('|')})\b`, 'g');
    for (const m of free.matchAll(colorNames)) {
        const end = m.index + m[0].length;
        if (open(isHex).some(([k, p]) => near(k, p, m.index, end)))
            colors.push({ value: COLOR_HEX[m[1]], start: m.index, end });
    }
    for (const c of colors) {
        const fields = open(isHex);
        const hit = fields.find(([k, p]) => near(k, p, c.start, c.end)) ?? fields[0];
        if (!hit) break;
        args[hit[0]] = c.value;
        take(c.start, c.end);
    }

    // Page ranges: "pages 3-5", "page 2", "pages 2, 4 and 9", "pages 1 to 5", or a bare "1-3, 4-10"
    for (const [k] of open(isRange)) {
        const part = String.raw`\d+(?:\s*(?:-|–|to|through)\s*\d+)?`;
        const list = String.raw`${part}(?:\s*(?:,|and|&)\s*${part})*`;
        const m =
            new RegExp(String.raw`\bpages?\s+(${list})`).exec(free) ??
            new RegExp(String.raw`\b(\d+\s*[-–]\s*\d+(?:\s*(?:,|and|&)\s*${part})*)`).exec(free);
        if (!m) continue;
        args[k] = m[1]
            .replace(/\s*(?:–|to|through)\s*/g, '-')
            .replace(/\s*(?:and|&)\s*/g, ',')
            .replace(/\s+/g, '');
        take(m.index, m.index + m[0].length);
    }

    // Width × height
    const size = /\b(\d+)\s*[x×]\s*(\d+)\b/.exec(free);
    const wh = ['width', 'height'].filter((k) => k in action.parameters.properties && !(k in args));
    if (size && wh.length === 2) {
        args.width = Number(size[1]);
        args.height = Number(size[2]);
        take(size.index, size.index + size[0].length);
    }

    // Choices named in the text (not On/Off, which are read below from the setting's own name)
    for (const [k, p] of open((p) => !!p.enum && !isToggle(p))) {
        const hits = p
            .enum!.flatMap((choice) =>
                [choice, ...(CHOICE_SYNONYMS[choice.toLowerCase()] ?? [])].map((form) => {
                    const re = new RegExp(
                        String.raw`(?<![\w:.])${escape(norm(form)).replace(/ /g, '[\\s-]+')}(?:ly|s|al)?(?![\w:])`,
                    );
                    const m = re.exec(norm(free));
                    return m && { choice, start: m.index, end: m.index + m[0].length };
                }),
            )
            .filter((h) => h !== null);
        // Typos: "lettre" for Letter, "bottom rgiht" for Bottom right
        if (!hits.length) {
            const tokens = [...norm(free).matchAll(/[a-z0-9:&]+/g)];
            for (const choice of p.enum!) {
                const want = norm(choice).split(' ');
                const at = tokens.findIndex((_, i) =>
                    want.every((w, j) => tokens[i + j] && closeWord(w, tokens[i + j][0])),
                );
                if (at >= 0) {
                    const last = tokens[at + want.length - 1];
                    hits.push({
                        choice,
                        start: tokens[at].index,
                        end: last.index + last[0].length,
                    });
                }
            }
        }
        if (!hits.length) continue;
        // Several choices named: the one next to the setting's name, else the longest
        const best =
            hits.find((h) => near(k, p, h.start, h.end)) ??
            hits.find((h) => /\b(to|into|as)\s+$/.test(free.slice(0, h.start))) ??
            hits.sort((a, b) => b.end - b.start - (a.end - a.start))[0];
        args[k] = best.choice;
        take(best.start, best.end);
    }
    // A mode choice that is another setting's name ("Target size") follows from that setting
    for (const [k, p] of props.filter(([, p]) => p.enum && !isToggle(p))) {
        for (const choice of p.enum!) {
            const set = props.find(
                ([other, q]) =>
                    other !== k &&
                    other in args &&
                    q.description.toLowerCase() === choice.toLowerCase(),
            );
            if (set && !(k in args)) args[k] = choice;
        }
    }

    // Unquoted text, in passes over all text settings: right after the setting's name ("titled
    // Settings", "author to John Smith"), then after "saying", "the words" …, then an ALL-CAPS word
    // ("add a DRAFT watermark")
    const valueAt = (from: number, start: number, loose: boolean) => {
        const rest = text.slice(start);
        let value = rest.slice(0, TEXT_END.exec(rest)!.index).trim();
        // A lone token like "mysite.com" or "@studio" is a value too
        const token = /^\S*[^\sa-z]\S*$/i.test(value) && /[^a-z]/i.test(value);
        if (!value || NOT_A_VALUE.test(value) || !(loose || token || NAME_LIKE.test(value)))
            return null;
        // "CASE- starting at 100": a name stops at the first ordinary word after it
        if (/^[A-Z]/.test(value)) value = value.replace(/\s+[a-z]{4,}\b.*$/, '');
        take(from, start + value.length);
        return value;
    };
    for (const [k, p] of open(isFreeText)) {
        const names = labelWords(k, p);
        const re = new RegExp(
            String.raw`\b(?:${names.map(escape).join('|')})\w*(?:\s+text)?(?:\s(?:to|as|:|=|of|saying|reading|titled|called|named|like))?\s+`,
            'g',
        );
        for (const named of free.matchAll(re)) {
            const value = valueAt(
                named.index,
                named.index + named[0].length,
                CONNECTOR.test(named[0]) || /\stext\s+$/.test(named[0]),
            );
            if (value) {
                args[k] = value;
                break;
            }
        }
    }
    for (const [k] of open(isFreeText)) {
        const lead = [...free.matchAll(TEXT_LEAD)][0];
        const value = lead && valueAt(lead.index, lead.index + lead[0].length, lead[1] !== 'with');
        if (value) args[k] = value;
    }
    for (const [k, p] of open(isFreeText)) {
        const caps = [...text.matchAll(/\b[A-Z][A-Z0-9-]{2,}\b/g)].find(
            (m) => !CAPS_SKIP.has(m[0]) && free.slice(m.index, m.index + m[0].length).trim(),
        );
        if (
            caps &&
            labelWords(k, p).some((n) => /text|watermark|header|footer|title|prefix/.test(n))
        ) {
            args[k] = caps[0];
            take(caps.index, caps.index + caps[0].length);
        }
    }

    // Numbers: each goes to the setting whose name is next to it, else whose unit it carries,
    // else the first setting it fits
    const numbers = [...free.matchAll(/(?<![\w.:#-])-?\d+(?:\.\d+)?(?![\w.:]*\d)/g)].map((m) => {
        const end = m.index + m[0].length;
        const tail = free.slice(end).trimStart();
        const dim = /^(?:px|pixels?)?\s*(wide|width|tall|high|height)\b/.exec(tail)?.[1];
        const unit = dim
            ? /^w/.test(dim)
                ? 'width'
                : 'height'
            : (UNITS.find(([re]) => re.test(tail))?.[1] ?? '');
        return { value: Number(m[0]), start: m.index, end, unit };
    });
    const counter = COUNTER.test(lower);
    const first = props.find(([, p]) => p.type === 'number')?.[0];
    const pairs = numbers.flatMap((n) =>
        open((p) => p.type === 'number').flatMap(([k, p]) => {
            let value = n.value;
            if (n.unit === 'deg' && counter && value > 0) value = -value;
            if (value < (p.minimum ?? -Infinity) || value > (p.maximum ?? Infinity)) return [];
            const unit = paramUnit(p);
            const dimension = n.unit === 'width' || n.unit === 'height';
            if (dimension ? k !== n.unit : n.unit && unit && n.unit !== unit) return [];
            if (n.unit && !unit && !dimension) return [];
            const score =
                (near(k, p, n.start, n.end) ? 2 : 0) +
                (n.unit && n.unit === unit ? 1 : 0) +
                (dimension ? 3 : 0);
            // A number nothing points at only fills the action's main setting
            return score > 0 || k === first ? [{ n, k, value, score }] : [];
        }),
    );
    const order = props.map(([k]) => k);
    // "no shadow", "without a border": that setting to 0
    for (const [k, p] of open((p) => p.type === 'number' && (p.minimum ?? 0) <= 0)) {
        const names = labelWords(k, p).map(stem);
        const m = [...lower.matchAll(/\b(?:no|without(?: an?| any)?)\s+([a-z]+)/g)].find((m) =>
            names.includes(stem(m[1])),
        );
        if (m) args[k] = 0;
    }
    pairs.sort((a, b) => b.score - a.score || order.indexOf(a.k) - order.indexOf(b.k));
    const used = new Set<(typeof numbers)[number]>();
    for (const pair of pairs) {
        if (used.has(pair.n) || pair.k in args) continue;
        args[pair.k] = pair.value;
        used.add(pair.n);
    }

    // On/Off settings: on when the text names them ("horizontally", "repeating"), off when negated.
    // Words every toggle of the action shares ("mirror") don't count; turning one of a set on turns
    // the others off (flip vertically = not horizontally).
    const toggles = props.filter(([, p]) => isToggle(p));
    const shared =
        toggles.length > 1
            ? labelWords(...toggles[0]).filter((w) =>
                  toggles.every(([k, p]) => labelWords(k, p).includes(w)),
              )
            : [];
    const turnedOn: string[] = [];
    for (const [k, p] of toggles) {
        if (k in args) continue;
        const names = labelWords(k, p)
            .filter((w) => !shared.includes(w))
            .map(stem);
        const hit = [...lower.matchAll(/[a-z]+/g)].find((m) => names.includes(stem(m[0])));
        if (!hit) continue;
        const negated = NEGATION.test(lower.slice(0, hit.index));
        args[k] = negated ? 'Off' : 'On';
        if (!negated) turnedOn.push(k);
    }
    if (turnedOn.length && shared.length)
        for (const [k] of toggles) if (!(k in args)) args[k] = 'Off';

    return args;
}

const STEP_VERBS =
    'add apply blur brighten change combine compress convert copy crop cut darken delete duplicate export extract flip give insert make merge number put remove rename reorder resize reverse rotate save scale set sharpen shrink sign split stamp stitch trim turn watermark write'.split(
        ' ',
    );
/**
 * A request's steps: split at "then" and "after that", and at "and" or a comma before a verb
 * ("… and convert them"), not before a setting ("contrast to 80% and saturation to 120%").
 */
export function splitSteps(text: string): string[] {
    const verbs = STEP_VERBS.join('|');
    return text
        .split(
            new RegExp(
                String.raw`\s*(?:,\s*)?\b(?:and then|then|after that|afterwards|and also)\b\s*|\s*(?:,|\band\b|;)\s+(?=(?:also\s+)?(?:${verbs})\b)`,
                'i',
            ),
        )
        .map((s) => s.replace(/^[\s,;]+|[\s,;.!?]+$/g, ''))
        .filter((s) => /[a-z]/i.test(s));
}

/** How much one stated setting counts against MiniLM's similarity (cosine, 0–1). From the model bench. */
export const SETTING_WEIGHT = 0.06;
/**
 * MiniLM's matches, re-ordered by what the request states for each: an action the request gives
 * values for ("90 degrees" → Rotation) moves up past one it gives none for. At most two settings count.
 */
export function rerank<T extends { action: Action; score: number }>(
    text: string,
    hits: readonly T[],
    weight = SETTING_WEIGHT,
) {
    const value = (h: { score: number; settings: Args }) =>
        h.score + weight * Math.min(2, Object.keys(h.settings).length);
    return hits
        .map((h) => ({ ...h, settings: fillSettings(text, h.action) }))
        .sort((a, b) => value(b) - value(a));
}
