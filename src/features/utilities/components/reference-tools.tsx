import { StarIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { ContentCategory } from '@legacy/content-type/utils/content-type-data';
import type { StatusCodeCategory } from '@legacy/http-status/utils/http-status-data';
import type { MimeCategory } from '@legacy/mime-type/utils/mime-type-data';
import { CopyChip } from '@/features/json/components/result/cards-view';
import type { Operation } from '@/features/security/components/security-workspace';
import { cn } from '@/lib/utils';
import { KeyValue } from '@/components/workspace/mode';

import {
    CONTENT_META,
    contentMatches,
    CONTENTS,
    MIME_META,
    mimeMatches,
    MIMES,
    STATUS_META,
    statusMatches,
    STATUSES,
    type Content,
    type Mime,
    type Status,
} from '../reference';
import { Extensions, GroupedReference, type RefGroup, TypeName } from './reference-page';

const groupsOf = <K extends string>(
    meta: Record<K, { label: string }>,
    notes: Partial<Record<K, string>> = {},
): RefGroup[] =>
    (Object.keys(meta) as K[]).map((value) => ({
        value,
        label: meta[value].label,
        note: notes[value],
    }));

/* ---------------------------------------------------------------------------------------------- */
/* HTTP status codes: a card per code, grouped by class                                           */

const STATUS_GROUPS = groupsOf(STATUS_META, {
    '1xx': 'Received, keep going',
    '2xx': 'It worked',
    '3xx': 'Look somewhere else',
    '4xx': 'The request has a problem',
    '5xx': 'The server has a problem',
} as Partial<Record<StatusCodeCategory, string>>);
/** The code's colour, by class. */
const STATUS_TONE: Record<string, string> = {
    '1xx': 'text-sky-600 dark:text-sky-400',
    '2xx': 'text-brand-600 dark:text-brand-400',
    '3xx': 'text-amber-600 dark:text-amber-400',
    '4xx': 'text-orange-600 dark:text-orange-400',
    '5xx': 'text-rose-600 dark:text-rose-400',
};
const statusGroup = (s: Status) => s.category;
const statusCard = (s: Status) => ({
    label: `${s.code} ${s.phrase}`,
    text: s.description,
    ...(s.spec && { detail: s.spec }),
});

/** The selected code in the inspector: what it means, its spec, and the status line to copy. */
const statusDetail = (s: Status) => ({
    title: `${s.code} ${s.phrase}`,
    body: (
        <>
            <p className="m-0 text-ink">{s.description}</p>
            {s.spec && <KeyValue name="Spec">{s.spec}</KeyValue>}
            <KeyValue name="Class">{STATUS_META[s.category].label}</KeyValue>
            <div className="flex items-center justify-between gap-2 rounded-lg bg-surface-2 px-2.5 py-2 font-mono text-xs">
                HTTP/1.1 {s.code} {s.phrase}
                <CopyChip text={`${s.code} ${s.phrase}`} what={`${s.code} ${s.phrase}`} iconOnly />
            </div>
        </>
    ),
});

export function HttpStatusReference({ operation }: { operation: Operation }) {
    return (
        <GroupedReference
            label="HTTP status codes"
            noun="status codes"
            items={STATUSES}
            groups={STATUS_GROUPS}
            groupOf={statusGroup}
            matches={statusMatches}
            placeholder="Search by code or meaning, e.g. 404, 5 or “not found”"
            operation={operation}
            filename="http-status-codes.txt"
            card={statusCard}
            detail={statusDetail}
        >
            {(items, _group, pick) => (
                <ul className="sec-cascade grid">
                    {items.map((s) => (
                        <li key={s.code} className="sec-row border-b border-line">
                            <button
                                type="button"
                                aria-pressed={pick.selected === s}
                                onClick={() => pick.select(s)}
                                className="flex w-full items-baseline gap-3 px-4 py-2 text-left hover:bg-surface-2 aria-pressed:bg-brand-soft"
                            >
                                <span
                                    className={cn(
                                        'w-10 shrink-0 font-mono text-sm font-semibold tabular-nums',
                                        STATUS_TONE[s.category],
                                    )}
                                >
                                    {s.code}
                                </span>
                                <span className="w-44 shrink-0 truncate text-sm font-medium text-ink">
                                    {s.phrase}
                                </span>
                                <span className="min-w-0 flex-1 truncate text-sm text-subtle">
                                    {s.description}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </GroupedReference>
    );
}

/* ---------------------------------------------------------------------------------------------- */
/* MIME types: a table per top-level type                                                          */

const MIME_GROUPS = groupsOf(MIME_META as Record<MimeCategory, { label: string }>);
const mimeGroup = (m: Mime) => m.category;
const mimeCard = (m: Mime) => ({ label: m.mimeType, text: m.extensions.join(' ') });

export function MimeTypesReference({ operation }: { operation: Operation }) {
    return (
        <GroupedReference
            label="MIME types"
            noun="MIME types"
            items={MIMES}
            groups={MIME_GROUPS}
            groupOf={mimeGroup}
            matches={mimeMatches}
            placeholder="Search a type or an extension, e.g. .webp or image/png"
            operation={operation}
            filename="mime-types.txt"
            card={mimeCard}
        >
            {(items) => (
                <ul className="sec-cascade grid xl:grid-cols-2">
                    {items.map((m) => (
                        <li
                            key={m.key}
                            className="sec-row grid grid-cols-[minmax(0,1fr)_auto] border-b border-slate-100 xl:odd:border-r dark:border-white/5 items-center gap-x-4 gap-y-1 px-4 py-2 hover:bg-slate-50/70 sm:grid-cols-[minmax(0,1fr)_auto_auto] dark:hover:bg-white/[0.02]"
                        >
                            <TypeName type={m.mimeType} />
                            <span className="col-start-1 row-start-2 sm:col-start-2 sm:row-start-1">
                                <Extensions list={m.extensions} />
                            </span>
                            <CopyChip
                                text={m.mimeType}
                                what={m.mimeType}
                                iconOnly
                                className="row-span-2 sm:row-span-1"
                            />
                        </li>
                    ))}
                </ul>
            )}
        </GroupedReference>
    );
}

/* ---------------------------------------------------------------------------------------------- */
/* Content types: what each is for, common ones first, and the header ready to copy               */

const CONTENT_GROUPS = groupsOf(CONTENT_META as Record<ContentCategory, { label: string }>);
const contentGroup = (c: Content) => c.category;
const contentCard = (c: Content) => ({
    label: c.contentType,
    text: c.description,
    detail: `Content-Type: ${c.contentType}`,
});

/** Copies "Content-Type: …", the line you put in a request or response. */
function HeaderButton({ type }: { type: string }) {
    return (
        <CopyChip
            text={`Content-Type: ${type}`}
            what={`the Content-Type header for ${type}`}
            className="hidden md:inline-flex"
        />
    );
}

export function ContentTypesReference({ operation }: { operation: Operation }) {
    return (
        <GroupedReference
            label="Content types"
            noun="content types"
            items={CONTENTS}
            groups={CONTENT_GROUPS}
            groupOf={contentGroup}
            matches={contentMatches}
            placeholder="Search a type, an extension or a use, e.g. json, .csv or form"
            operation={operation}
            filename="content-types.txt"
            card={contentCard}
        >
            {(items) => (
                <ul className="sec-cascade grid xl:grid-cols-2">
                    {items.map((c) => (
                        <li
                            key={c.key}
                            className="sec-row flex items-center gap-4 border-b border-slate-100 px-4 py-2.5 hover:bg-slate-50/70 xl:odd:border-r dark:border-white/5 dark:hover:bg-white/[0.02]"
                        >
                            <div className="min-w-0 flex-1">
                                <p className="flex min-w-0 items-center gap-2">
                                    <TypeName type={c.contentType} />
                                    {c.common && (
                                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                                            <HugeiconsIcon icon={StarIcon} size={10} />
                                            Common
                                        </span>
                                    )}
                                </p>
                                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                    {c.description}
                                </p>
                            </div>
                            <span className="hidden max-w-56 shrink-0 lg:block">
                                <Extensions list={c.extensions} />
                            </span>
                            <span className="flex shrink-0 items-center gap-2">
                                <HeaderButton type={c.contentType} />
                                <CopyChip text={c.contentType} what={c.contentType} iconOnly />
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </GroupedReference>
    );
}
