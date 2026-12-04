import { AlertCircleIcon, FileScriptIcon, FileZipIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import { Segmented } from '@/components/ui/segmented';
import { DownloadButton } from '@/features/json/components/download-button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { CodeView } from '@/features/json/components/result/code-view';
import { TreeView } from '@/features/json/components/result/tree-view';
import type { DownloadFormat } from '@/features/json/download/formats';
import { formatBytes } from '@/features/json/engine/inspect';
import type { TaskId } from '@/features/json/tasks/registry';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import {
    BarSelect,
    Empty,
    Motion,
    Panel,
    SPLIT,
    TextPane,
} from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { saveFile } from '@/lib/download';
import { cn } from '@/lib/utils';

import {
    type BinaryFormat,
    byteOwners,
    DECODERS,
    type Decoded,
    ENCODERS,
    FILE_EXT,
    FORMAT_NAMES,
    type InputMode,
    parseJsonInput,
    readBytes,
    type Span,
    toBase64,
    toHex,
} from '../binary';
import { usePreference } from '../preferences';

type Props = { operation: Operation; task: TaskId };

const FORMAT_OF: Partial<Record<TaskId, BinaryFormat>> = {
    'msgpack-decode': 'msgpack',
    'msgpack-encode': 'msgpack',
    'cbor-decode': 'cbor',
    'cbor-encode': 'cbor',
    'protobuf-decode': 'protobuf',
};

export default function BinaryPage(props: Props) {
    const format = FORMAT_OF[props.task] ?? 'msgpack';
    return props.task.endsWith('-encode') ? (
        <Encode key={format} {...props} format={format as 'msgpack' | 'cbor'} />
    ) : (
        <Decode key={format} {...props} format={format} />
    );
}

const MODES = [
    { value: 'auto', label: 'Auto' },
    { value: 'hex', label: 'Hex' },
    { value: 'base64', label: 'Base64' },
] as const;

/** A dropped file can be up to this big; it goes into the box as hex. */
const MAX_FILE = 1024 * 1024;

const EXAMPLE: Record<BinaryFormat, string> = {
    msgpack: '82 a1 61 01 a1 62 92 02 03',
    cbor: 'a2 61 61 01 61 62 82 02 03',
    protobuf: '08 96 01 12 07 74 65 73 74 69 6e 67',
};

/** MessagePack, CBOR or Protobuf bytes (hex, base64 or a file) in, JSON out. */
function Decode({ operation, task, format }: Props & { format: BinaryFormat }) {
    const name = FORMAT_NAMES[format];
    const [text, setText] = usePreference(`binary.${format}.bytes`, '');
    const [mode, setMode] = usePreference<InputMode>('binary.mode', 'auto');
    const [view, setView] = usePreference<'json' | 'tree' | 'bytes'>('binary.view', 'json');
    const [fileError, setFileError] = useState('');
    const input = useDeferredValue(text);

    const outcome = useMemo(() => {
        if (!input.trim()) return null;
        try {
            const read = readBytes(input, mode);
            const decoded = DECODERS[format](read.bytes);
            return {
                ...decoded,
                raw: read.bytes,
                as: read.as,
                json: JSON.stringify(decoded.value, null, 2),
            };
        } catch (e) {
            return { error: (e as Error).message };
        }
    }, [format, input, mode]);
    const ok = outcome && !('error' in outcome) ? outcome : null;
    const file = `${format}.json`;

    const { publish } = operation;
    useEffect(() => {
        publish(
            ok
                ? {
                      cards: [
                          { label: 'JSON', text: ok.json },
                          ...ok.notes.map((n) => ({ label: 'Note', text: n })),
                      ],
                      text: ok.json,
                      file,
                      title: `${name} · ${formatBytes(ok.bytes)}`,
                  }
                : undefined,
        );
    }, [file, name, ok, publish]);

    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title={name}
                text={text}
                setText={(v) => {
                    setFileError('');
                    setText(v);
                }}
                placeholder={`Hex or base64, e.g.\n${EXAMPLE[format]}\n\nor drop a .${FILE_EXT[format]} file`}
                meta={ok ? `${ok.as} · ${formatBytes(ok.bytes)}` : undefined}
                action={
                    <BarSelect
                        label="Read as"
                        hideLabel
                        value={mode}
                        onChange={setMode}
                        options={MODES}
                    />
                }
                onFileDrop={(f) => {
                    if (f.size > MAX_FILE) {
                        setFileError(
                            `${f.name} is ${formatBytes(f.size)}; files up to 1 MB can be read here`,
                        );
                        return;
                    }
                    setFileError('');
                    void f.arrayBuffer().then((b) => {
                        const bytes = new Uint8Array(b);
                        setMode('auto');
                        setText(toHex(bytes, bytes.length <= 4096 ? ' ' : ''));
                    });
                }}
            />
            <Panel
                fill
                flush
                title={operation.result?.snapshot ? 'Saved JSON' : 'JSON'}
                actions={
                    ok && (
                        <>
                            <Segmented
                                variant="options"
                                ariaLabel="Show"
                                value={view}
                                onChange={setView}
                                items={[
                                    { value: 'json', label: 'JSON' },
                                    { value: 'tree', label: 'Tree' },
                                    { value: 'bytes', label: 'Bytes' },
                                ]}
                            />
                            <ResultActions operation={operation} copyLabel="JSON" filename={file} />
                        </>
                    )
                }
            >
                <Motion
                    motionKey={
                        fileError || !outcome
                            ? 'empty'
                            : 'error' in outcome
                              ? 'error'
                              : `ok:${view}`
                    }
                    className="ws-scroll min-h-0 flex-1 overflow-auto"
                >
                    {fileError ? (
                        <div className="p-4">
                            <ToolError message={fileError} />
                        </div>
                    ) : !outcome ? (
                        <Empty task={task} title="The JSON will appear here">
                            {format === 'protobuf'
                                ? 'Paste Protobuf bytes as hex or base64 on the left, or drop a file. Without the .proto, fields come out by number, and strings and nested messages are guesses.'
                                : `Paste ${name} as hex or base64 on the left, or drop a file. Binary values come out as {"$bytes": "hex"}${format === 'cbor' ? ', tags as {"$tag": n, "value": …}' : ', extensions as {"$ext": n, …}'}.`}
                        </Empty>
                    ) : 'error' in outcome ? (
                        <div className="p-4">
                            <ToolError message={outcome.error ?? ''} />
                        </div>
                    ) : (
                        <>
                            <Notes notes={ok!.notes} />
                            {view === 'bytes' ? (
                                <ByteMap bytes={ok!.raw} spans={ok!.spans} />
                            ) : view === 'tree' ? (
                                <div className="sec-swap p-3">
                                    <TreeView value={ok!.value} />
                                </div>
                            ) : (
                                <div className="sec-swap px-1">
                                    <CodeView text={ok!.json} language="json" wrap={false} />
                                </div>
                            )}
                        </>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

const PLACEHOLDER = `JSON to encode, e.g.
{"name": "Pen", "qty": 3, "tags": ["blue"]}

{"$bytes": "00ff"} writes binary`;

/** JSON in, MessagePack or CBOR bytes out (hex, base64, or the file). */
function Encode({ operation, task, format }: Props & { format: 'msgpack' | 'cbor' }) {
    const name = FORMAT_NAMES[format];
    const [text, setText] = usePreference(`binary.${format}.json`, '');
    const [view, setView] = usePreference<'hex' | 'base64' | 'bytes'>('binary.out', 'hex');
    const input = useDeferredValue(text);

    const outcome = useMemo(() => {
        if (!input.trim()) return null;
        try {
            const bytes = ENCODERS[format](parseJsonInput(input));
            const decoded: Decoded = DECODERS[format](bytes);
            return { bytes, spans: decoded.spans, hex: toHex(bytes, ' '), base64: toBase64(bytes) };
        } catch (e) {
            return { error: (e as Error).message };
        }
    }, [format, input]);
    const ok = outcome && !('error' in outcome) ? outcome : null;
    const shown = ok ? (view === 'base64' ? ok.base64 : ok.hex) : '';
    const ext = FILE_EXT[format];

    const { publish } = operation;
    useEffect(() => {
        publish(
            ok
                ? {
                      cards: [
                          { label: 'Hex', text: ok.hex },
                          { label: 'Base64', text: ok.base64 },
                      ],
                      text: ok.hex,
                      file: `${ext}.hex.txt`,
                      title: `${name} · ${formatBytes(ok.bytes.length)}`,
                  }
                : undefined,
        );
    }, [ext, name, ok, publish]);

    const formats: DownloadFormat[] = ok
        ? [
              {
                  id: 'file',
                  group: 'Data',
                  label: `${name} file (.${ext})`,
                  hint: 'The bytes themselves',
                  icon: FileZipIcon,
                  file: `data.${ext}`,
                  isDefault: true,
                  build: async () => ({
                      data: new Blob([ok.bytes as Uint8Array<ArrayBuffer>], {
                          type: 'application/octet-stream',
                      }),
                      mime: 'application/octet-stream',
                  }),
              },
              {
                  id: 'hex',
                  group: 'Data',
                  label: 'Hex (.txt)',
                  hint: 'The bytes as hex text',
                  icon: FileScriptIcon,
                  file: `${ext}.hex.txt`,
                  build: async () => ({ data: ok.hex, mime: 'text/plain' }),
              },
              {
                  id: 'base64',
                  group: 'Data',
                  label: 'Base64 (.txt)',
                  hint: 'The bytes as base64 text',
                  icon: FileScriptIcon,
                  file: `${ext}.base64.txt`,
                  build: async () => ({ data: ok.base64, mime: 'text/plain' }),
              },
          ]
        : [];

    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="JSON"
                text={text}
                setText={setText}
                colour="json"
                placeholder={PLACEHOLDER}
                onFileDrop={(f) => void f.text().then(setText)}
            />
            <Panel
                fill
                flush
                title={operation.result?.snapshot ? `Saved ${name}` : name}
                actions={
                    ok && (
                        <>
                            <Segmented
                                variant="options"
                                ariaLabel="Show"
                                value={view}
                                onChange={setView}
                                items={[
                                    { value: 'hex', label: 'Hex' },
                                    { value: 'base64', label: 'Base64' },
                                    { value: 'bytes', label: 'Bytes' },
                                ]}
                            />
                            <CopyChip
                                text={view === 'base64' ? ok.base64 : ok.hex}
                                what={view === 'base64' ? 'base64' : 'hex'}
                                labelClassName="max-sm:hidden"
                            />
                            <DownloadButton
                                formats={formats}
                                disabled={false}
                                onPick={(f) =>
                                    void f
                                        .build?.()
                                        .then(({ data, mime }) => saveFile(data, f.file, mime))
                                }
                            />
                        </>
                    )
                }
            >
                <Motion
                    motionKey={!outcome ? 'empty' : 'error' in outcome ? 'error' : `ok:${view}`}
                    className="ws-scroll min-h-0 flex-1 overflow-auto"
                >
                    {!outcome ? (
                        <Empty task={task} title="The bytes will appear here">
                            {`Write JSON on the left. {"$bytes": "hex"} writes binary, ${format === 'cbor' ? '{"$tag": n, "value": …} a tag' : '{"$ext": n, "$bytes": "hex"} an extension'}, and {"$int": "digits"} an integer past 2^53.`}
                        </Empty>
                    ) : 'error' in outcome ? (
                        <div className="p-4">
                            <ToolError message={outcome.error ?? ''} />
                        </div>
                    ) : (
                        <>
                            <p className={HEAD}>{byteCount(ok!.bytes.length)}</p>
                            {view === 'bytes' ? (
                                <ByteMap bytes={ok!.bytes} spans={ok!.spans} />
                            ) : (
                                <div className="sec-swap px-1">
                                    <CodeView text={shown} language="text" wrap />
                                </div>
                            )}
                        </>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

const HEAD =
    'border-b border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400';

function Notes({ notes }: { notes: string[] }) {
    if (!notes.length) return null;
    return (
        <section aria-label="Notes" className="border-b border-slate-200 dark:border-white/10">
            <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                {notes.map((n) => (
                    <li
                        key={n}
                        className="sec-row flex items-start gap-2 bg-amber-50/60 px-4 py-2 text-sm dark:bg-amber-500/5"
                    >
                        <HugeiconsIcon
                            icon={AlertCircleIcon}
                            size={15}
                            className="mt-0.5 shrink-0 text-amber-500"
                        />
                        <span className="min-w-0 break-words">{n}</span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/** How many bytes the map shows; the JSON view has all of them. */
const MAP_LIMIT = 4096;

const TONES = {
    text: 'text-emerald-700 dark:text-emerald-300',
    number: 'text-sky-700 dark:text-sky-300',
    bytes: 'text-amber-700 dark:text-amber-300',
    other: 'text-violet-700 dark:text-violet-300',
    structure: 'text-slate-500 dark:text-slate-400',
} as const;
const LEGEND: [keyof typeof TONES, string][] = [
    ['structure', 'Structure'],
    ['text', 'Text'],
    ['number', 'Number'],
    ['bytes', 'Bytes'],
    ['other', 'Other'],
];

function tone(kind: string): keyof typeof TONES {
    if (/str|text/.test(kind)) return 'text';
    if (/array|map|message|group|tag|ext/.test(kind)) return 'structure';
    if (/bin|bytes/.test(kind)) return 'bytes';
    if (/nil|null|true|false|undefined|simple|empty/.test(kind)) return 'other';
    return 'number';
}

/** A hex dump where pointing at a byte lights up every byte of the value it belongs to. */
function ByteMap({ bytes, spans }: { bytes: Uint8Array; spans: Span[] }) {
    const shown = Math.min(bytes.length, MAP_LIMIT);
    const owners = useMemo(() => byteOwners(spans, shown), [spans, shown]);
    const [active, setActive] = useState<number | null>(null);
    const span = active === null ? null : spans[active];
    const rows = Math.ceil(shown / 16);
    const pick = (e: React.SyntheticEvent) => {
        const i = Number((e.target as HTMLElement).dataset.i);
        if (Number.isInteger(i) && owners[i] >= 0) setActive(owners[i]);
    };
    return (
        <div className="sec-swap">
            <div className={cn(HEAD, 'flex flex-wrap items-center gap-x-3 gap-y-1')}>
                {LEGEND.map(([t, label]) => (
                    <span key={t} className={cn('font-medium', TONES[t])}>
                        {label}
                    </span>
                ))}
                {bytes.length > MAP_LIMIT && (
                    <span className="ml-auto">
                        First {formatBytes(MAP_LIMIT)} of {formatBytes(bytes.length)}
                    </span>
                )}
            </div>
            <p aria-live="polite" className="min-h-9 px-4 py-2 font-mono text-xs break-words">
                {span ? (
                    <>
                        <span className="font-semibold">{span.path}</span>
                        <span className="text-slate-500 dark:text-slate-400">
                            {' '}
                            · {span.kind} · bytes {span.start}–{span.end - 1} (
                            {span.end - span.start} B)
                        </span>
                    </>
                ) : (
                    <span className="font-sans text-slate-500 dark:text-slate-400">
                        Point at a byte to see which value it belongs to.
                    </span>
                )}
            </p>
            <div
                className="overflow-x-auto px-4 pb-4 font-mono text-xs leading-6"
                onMouseOver={pick}
                onClick={pick}
            >
                {Array.from({ length: rows }, (_, row) => {
                    const from = row * 16;
                    const cells = Array.from(
                        { length: Math.min(16, shown - from) },
                        (_, k) => from + k,
                    );
                    return (
                        <div key={row} className="flex w-max gap-4">
                            <span className="text-slate-400 select-none dark:text-slate-500">
                                {from.toString(16).padStart(6, '0')}
                            </span>
                            <span className="flex">
                                {cells.map((i) => {
                                    const o = owners[i];
                                    const s = o >= 0 ? spans[o] : null;
                                    const head = s ? i < s.start + s.head : false;
                                    const lit = s !== null && o === active;
                                    return (
                                        <span
                                            key={i}
                                            data-i={i}
                                            className={cn(
                                                'cursor-default rounded-sm px-[3px]',
                                                s ? TONES[tone(s.kind)] : 'text-slate-400',
                                                head && 'opacity-60',
                                                lit &&
                                                    'bg-brand-100 opacity-100 dark:bg-brand-500/25',
                                                (i - from) % 8 === 7 && 'mr-2',
                                            )}
                                        >
                                            {bytes[i].toString(16).padStart(2, '0')}
                                        </span>
                                    );
                                })}
                            </span>
                            <span aria-hidden className="text-slate-400 dark:text-slate-500">
                                {cells
                                    .map((i) =>
                                        bytes[i] >= 32 && bytes[i] < 127
                                            ? String.fromCharCode(bytes[i])
                                            : '·',
                                    )
                                    .join('')}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

const byteCount = (n: number) =>
    n < 1024
        ? `${n} byte${n === 1 ? '' : 's'}`
        : `${formatBytes(n)} · ${n.toLocaleString('en')} bytes`;
