import { Search01Icon } from '@hugeicons/core-free-icons';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import {
    type AsciiCategory,
    type AsciiEntry,
    CATEGORY_META,
    getAllEntries,
} from '@legacy/ascii-table/utils/ascii-data';
import { ResultActions } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { cn } from '@/lib/utils';

import { TextBox, ValueRows, type ValueRow } from './kit';

/** 128–159 are the C1 control codes: nothing to draw, so their standard short names. */
const C1 =
    'PAD HOP BPH NBH IND NEL SSA ESA HTS HTJ VTS PLD PLU RI SS2 SS3 DCS PU1 PU2 STS CCH MW SPA EPA SOS SGCI SCI CSI ST OSC PM APC'.split(
        ' ',
    );
/** The data names 128–255 just "Extended 80": give them real names. */
const ENTRIES: AsciiEntry[] = getAllEntries().map((e) => {
    const d = e.decimal;
    if (d >= 128 && d < 160)
        return { ...e, name: C1[d - 128], description: `C1 control ${C1[d - 128]}` };
    if (d === 160) return { ...e, name: 'NBSP', description: 'No-break space' };
    if (d === 173) return { ...e, name: 'SHY', description: 'Soft hyphen' };
    if (e.category === 'extended')
        return { ...e, name: e.char, description: `Latin-1 “${e.char}”` };
    return e;
});
const CATEGORIES = (Object.keys(CATEGORY_META) as AsciiCategory[]).map((value) => ({
    value,
    label: CATEGORY_META[value].label,
}));
const isControl = (e: AsciiEntry) => e.decimal < 32 || (e.decimal >= 127 && e.decimal < 160);
/** Nothing visible to draw (controls, space, no-break space, soft hyphen): shown by name. */
const invisible = (e: AsciiEntry) =>
    isControl(e) || e.decimal === 32 || e.decimal === 160 || e.decimal === 173;
/** What a tile shows: the character, or an invisible one's short name (NUL, LF, SP, NBSP). */
const glyph = (e: AsciiEntry) => (invisible(e) ? (e.decimal === 32 ? 'SP' : e.name) : e.char);
const hex = (e: AsciiEntry) => e.hex.toUpperCase().padStart(2, '0');

const TILE: Record<AsciiCategory, string> = {
    control: 'bg-rose-50/60 text-rose-700 dark:bg-rose-500/[0.06] dark:text-rose-300',
    printable: 'bg-white text-slate-900 dark:bg-zinc-900 dark:text-white',
    extended: 'bg-slate-50 text-slate-700 dark:bg-white/[0.03] dark:text-slate-200',
};

/**
 * A number (65), hex (0x41, \x41) or the character itself (A, case kept) finds that character;
 * anything else searches names and descriptions.
 */
function matches(e: AsciiEntry, query: string, raw: string): boolean {
    if (/^\d{1,3}$/.test(query)) return e.decimal === Number(query);
    const h = /^(?:0x|\\x)([0-9a-f]{1,2})$/.exec(query);
    if (h) return e.decimal === parseInt(h[1], 16);
    if (raw.length === 1) return String.fromCharCode(e.decimal) === raw;
    return `${e.name} ${e.description}`.toLowerCase().includes(query);
}

/** Every way to write a character. */
function forms(e: AsciiEntry): ValueRow[] {
    const ch = String.fromCharCode(e.decimal);
    return [
        ...(isControl(e) ? [] : [{ label: 'Character', value: ch }]),
        { label: 'Decimal', value: String(e.decimal) },
        { label: 'Hexadecimal', value: `0x${hex(e)}` },
        { label: 'Octal', value: `0o${e.decimal.toString(8).padStart(3, '0')}` },
        { label: 'Binary', value: e.binary },
        { label: 'Unicode', value: `U+${hex(e).padStart(4, '0')}` },
        { label: 'HTML', value: e.htmlEntity || `&#${e.decimal};` },
        {
            label: 'URL',
            value: encodeURIComponent(ch).length > 1 ? encodeURIComponent(ch) : `%${hex(e)}`,
        },
        { label: 'Escape', value: e.escapeSequence || `\\x${hex(e)}` },
    ];
}

/**
 * ASCII table: all 256 characters as a chart, 16 to a row (so 0x41 sits in row 4, column 1). Pick
 * one for every way to write it. The search dims what doesn't match, so the chart keeps its shape.
 */
export function AsciiReference({ operation }: { operation: Operation }) {
    const [search, setSearch] = useState('');
    const raw = useDeferredValue(search.trim());
    const query = raw.toLowerCase();
    const [category, setCategory] = useState('all');
    const [picked, setPicked] = useState(65);

    const shown = useMemo(
        () => (category === 'all' ? ENTRIES : ENTRIES.filter((e) => e.category === category)),
        [category],
    );
    const hits = useMemo(
        () =>
            query
                ? new Set(shown.filter((e) => matches(e, query, raw)).map((e) => e.decimal))
                : null,
        [query, raw, shown],
    );
    // The picked character, or the first match when a search leaves it out
    const current = ENTRIES[hits && !hits.has(picked) && hits.size ? [...hits][0] : picked];
    const count = hits ? hits.size : shown.length;

    const { publish } = operation;
    useEffect(() => {
        const list = hits ? shown.filter((e) => hits.has(e.decimal)) : shown;
        publish(
            list.length
                ? {
                      cards: list.map((e) => ({
                          label: `${e.decimal} · 0x${hex(e)}`,
                          text: isControl(e) ? e.name : String.fromCharCode(e.decimal),
                          detail: e.description || e.name,
                          group: CATEGORY_META[e.category].label,
                      })),
                      text: list
                          .map(
                              (e) =>
                                  `${String(e.decimal).padStart(3)}  0x${hex(e)}  ${glyph(e).padEnd(4)}  ${e.description || e.name}`,
                          )
                          .join('\n'),
                  }
                : undefined,
        );
    }, [hits, publish, shown]);

    return (
        <Card label="ASCII table">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        <span
                            className="mr-1 text-xs whitespace-nowrap text-slate-500 tabular-nums"
                            aria-live="polite"
                        >
                            {count} {count === 1 ? 'character' : 'characters'}
                        </span>
                        {count > 0 && (
                            <ResultActions operation={operation} filename="ascii-table.txt" />
                        )}
                    </>
                }
            >
                <TextBox
                    label="Search characters"
                    icon={Search01Icon}
                    value={search}
                    onChange={setSearch}
                    placeholder="A character, a code (65, 0x41) or a name, e.g. tab"
                    type="search"
                    className="sm:max-w-md"
                />
                <BarSelect
                    label="Category"
                    value={category}
                    onChange={setCategory}
                    options={[
                        { value: 'all', label: `All · ${ENTRIES.length}` },
                        ...CATEGORIES.map((c) => ({
                            value: c.value,
                            label: `${c.label} · ${ENTRIES.filter((e) => e.category === c.value).length}`,
                        })),
                    ]}
                />
            </Bar>
            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                <div className="ws-scroll min-h-0 flex-1 overflow-y-auto p-4">
                    <ul
                        key={category}
                        aria-label="Characters"
                        className="sec-swap grid grid-cols-8 gap-1.5 sm:grid-cols-16"
                    >
                        {shown.map((e) => {
                            const dim = hits !== null && !hits.has(e.decimal);
                            const on = e.decimal === current.decimal;
                            return (
                                <li key={e.decimal}>
                                    <button
                                        type="button"
                                        aria-pressed={on}
                                        aria-label={`${e.decimal}, ${e.description || e.name}`}
                                        title={`${e.decimal} · 0x${hex(e)} · ${e.description || e.name}`}
                                        onClick={() => setPicked(e.decimal)}
                                        className={cn(
                                            'grid h-14 w-full place-items-center content-center gap-0.5 rounded-lg border border-slate-200 transition-[opacity,box-shadow] hover:border-slate-300 dark:border-white/10 dark:hover:border-white/20',
                                            TILE[e.category],
                                            dim && 'opacity-20',
                                            on &&
                                                'border-brand-400 ring-2 ring-brand-200 dark:border-brand-500/60 dark:ring-brand-500/30',
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                'font-mono leading-none',
                                                invisible(e)
                                                    ? 'text-[11px] font-semibold'
                                                    : 'text-lg',
                                            )}
                                        >
                                            {glyph(e)}
                                        </span>
                                        <span className="font-mono text-[10px] leading-none text-slate-400 tabular-nums">
                                            {e.decimal} · {hex(e)}
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>
                <aside
                    aria-label="Selected character"
                    className="ws-scroll max-h-[45%] shrink-0 overflow-y-auto border-t border-slate-200 lg:max-h-none lg:w-80 lg:border-t-0 lg:border-l xl:w-96 dark:border-white/10"
                >
                    <div key={current.decimal} className="sec-swap">
                        <div className="flex items-center gap-4 p-4">
                            <span
                                className={cn(
                                    'grid size-16 shrink-0 place-items-center rounded-xl border border-slate-200 font-mono dark:border-white/10',
                                    TILE[current.category],
                                    invisible(current) ? 'text-base font-semibold' : 'text-3xl',
                                )}
                            >
                                {glyph(current)}
                            </span>
                            <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                    {current.description || current.name}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                    {CATEGORY_META[current.category].label}
                                    {isControl(current) && ` · ${current.name}`}
                                </p>
                            </div>
                        </div>
                        <ValueRows
                            rows={forms(current)}
                            className="border-t border-slate-200 dark:border-white/10"
                            narrow
                        />
                    </div>
                </aside>
            </div>
        </Card>
    );
}
