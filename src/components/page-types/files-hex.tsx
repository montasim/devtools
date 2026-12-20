import { BinaryIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { useState } from 'react';

import { FileCompareMain } from '@/components/page-types/file-compare-main';
import { FileDigestPane } from '@/components/page-types/file-digest-pane';
import { FileDigestStatus } from '@/components/page-types/file-digest-status';
import { FilesHexStatus } from '@/components/page-types/files-hex-status';
import { FILES_HEX_TOOLS } from '@/components/page-types/files-hex-tools';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import {
    CodeBlock,
    CodeSurface,
    CopyButton,
    Match,
    Pane,
    StatusNote,
    Token,
} from '@/components/ui/code';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer, InspectorSection, KeyValue, StripField } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { FILE_LIMITS } from '@/lib/file-limits';
import { hexRows, parseOffset } from '@/lib/hex-dump';
import { findBytes } from '@/lib/hex-find';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    drop: {
        icon: BinaryIcon,
        title: 'Drop any file',
        detail: 'See its bytes, type, signature and checksums. Nothing is uploaded.',
        action: 'Choose file',
        limit: FILE_LIMITS.any,
    },
    work: {
        title: 'Hashing',
        steps: [
            { label: 'Read and hash the file', seconds: 4, total: 512, unit: 'KB' },
            { label: 'Format the digest', seconds: 0.4 },
        ],
    },
    error: {
        title: 'Empty file',
        detail: 'The file has 0 bytes, so there’s nothing to show.',
        action: 'Choose another',
    },
    warning: {
        title: 'Large file',
        detail: '1.2 GB. Bytes load as you scroll; Find searches the first 256 MB.',
    },
};

const BYTES = [
    0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x02, 0x00, 0x3e, 0x00, 0x01, 0x00, 0x00, 0x00, 0xc0, 0x34, 0x40, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x40, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0xe8, 0x1a, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x40, 0x00, 0x38, 0x00, 0x09, 0x00, 0x40, 0x00, 0x1d, 0x00, 0x1c, 0x00,
];

const SELECTED: [number, number] = [0x18, 0x1c];

const FILE_COMPARE_GUIDE = {
    steps: [
        'Drop the two files, up to 10 GB each, or choose them, to compare them byte by byte on this device',
        'Differences lists each byte range that differs. Unified shows the first file’s bytes (−) above the second’s (+); Side by side puts the first file on the left and the second on the right, with the differing bytes marked',
        'Previous change and Next change jump from one range to the next and show where you are, like Change 2 of 3. N and Shift+N, or Alt+Down and Alt+Up, do the same',
        'Full screen shows only the differences over the whole window. Exit full screen or Esc returns',
        'Copy copies the list; Download saves it as text or CSV',
    ],
    tip: 'Unified or Side by side is remembered for next time.',
};

const HISTORY: HistorySeed[] = [
    { label: 'Open logo.png', kind: 'open', minutesAgo: 23 },
    { label: 'Go to 0x0400', kind: 'edit', minutesAgo: 20 },
    { label: 'SHA-256', kind: 'run', minutesAgo: 19 },
    { label: 'Copy the digest', kind: 'export', minutesAgo: 2 },
];

export function FilesHexPage({ title = 'Hex viewer', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const own = identity ? FILES_HEX_TOOLS[identity.id] : undefined;
    const [goTo, setGoTo] = useState('0x0000');
    const [show, setShow] = useState('hex');
    const [width, setWidth] = useState('16');
    const [find, setFind] = useState('');
    const perRow = Number(width);
    const offset = parseOffset(goTo);
    const search = findBytes(BYTES, find);
    const first = search.hits[0];
    const selected: [number, number] =
        first === undefined ? SELECTED : [first, first + search.needle.length];
    const picked = BYTES.slice(...selected);
    const hex = (value: number) => `0x${value.toString(16).toUpperCase().padStart(2, '0')}`;
    const rows = hexRows(BYTES, perRow, selected);
    const hitRows = new Set(
        search.hits.flatMap((at) => [
            Math.floor(at / perRow),
            Math.floor((at + search.needle.length - 1) / perRow),
        ]),
    );
    const target = offset === undefined ? -1 : Math.floor(offset / perRow);
    const lines = rows.map((row) => (
        <>
            <Token kind="muted">{row.label}</Token>
            {'  '}
            {(show === 'hex' ? row.hex : row.text).map((part, i) =>
                part.match ? (
                    <Match key={i} selection="flat">
                        {part.text}
                    </Match>
                ) : (
                    part.text
                ),
            )}
            {show === 'hex' ? (
                <>
                    {'   '}
                    <Token kind="muted">{row.ascii}</Token>
                </>
            ) : null}
        </>
    ));
    if (own)
        return (
            <ToolWorkspace
                history={[{ label: `Open ${own.file.name}`, kind: 'open', minutesAgo: 6 }]}
                guide={identity?.id === 'file-compare' ? FILE_COMPARE_GUIDE : undefined}
                state={state}
                states={{ ...own.states, drop: { ...own.states.drop, icon: BinaryIcon } }}
                title={title}
                tasks={tasks ?? [{ label: title }]}
                file={{ ...own.file, icon: BinaryIcon, onRemove: () => undefined }}
                canUndo
                mainAction={{
                    label: 'Download',
                    menuLabel: 'Download options',
                    items: own.downloads.map((label) => ({ label })),
                }}
                main={
                    identity?.id === 'file-compare' ? (
                        <FileCompareMain title={own.paneTitle} lines={own.lines} />
                    ) : (
                        <Pane title={own.paneTitle} titleSize="xs" actions={<CopyButton />}>
                            <CodeSurface>
                                <CodeBlock lines={own.lines} numbered={false} />
                            </CodeSurface>
                        </Pane>
                    )
                }
                status={<FilesHexStatus tool={own} />}
                inspectorLabel={own.section.title}
                inspector={
                    <InspectorSection title={own.section.title}>
                        {own.section.facts.map(([label, value]) => (
                            <KeyValue key={label} label={label}>
                                {value}
                            </KeyValue>
                        ))}
                    </InspectorSection>
                }
            />
        );
    if (identity?.id === 'file-checksum')
        return (
            <ToolWorkspace
                history={[
                    { label: 'Open installer-2.4.1.dmg', kind: 'open', minutesAgo: 6 },
                    { label: 'Hash the file', kind: 'run', minutesAgo: 5 },
                ]}
                state={state}
                states={STATES}
                title={title}
                tasks={tasks ?? [{ label: title }]}
                file={{
                    name: 'installer-2.4.1.dmg',
                    detail: '84.2 MB',
                    icon: BinaryIcon,
                    onRemove: () => undefined,
                }}
                canUndo
                mainAction={{
                    label: 'Download',
                    menuLabel: 'Download options',
                    items: [{ label: 'checksum.txt' }, { label: 'SHA256SUMS' }],
                }}
                main={<FileDigestPane />}
                status={<FileDigestStatus />}
                keepInspector
                inspectorLabel="File"
                inspector={
                    <InspectorSection title="File">
                        <KeyValue label="Size">88,290,304 bytes</KeyValue>
                        <KeyValue label="Type">Apple disk image</KeyValue>
                    </InspectorSection>
                }
            />
        );
    return (
        <ToolWorkspace
            history={HISTORY}
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name: 'firmware.bin',
                detail: '512 KB',
                icon: BinaryIcon,
                onRemove: () => undefined,
            }}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [{ label: 'Hex dump (.txt)' }, { label: 'Selection as binary' }],
            }}
            sheetTitle="Selection"
            options={
                <>
                    <Input
                        icon={Search01Icon}
                        width="wide"
                        placeholder="Find bytes or text"
                        aria-label="Find bytes or text"
                        value={find}
                        onChange={(event) => setFind(event.target.value)}
                        aria-invalid={Boolean(find.trim()) && !search.hits.length}
                    />
                    <StripField label="Go to">
                        <Input
                            width="fit"
                            value={goTo}
                            onChange={(event) => setGoTo(event.target.value)}
                            aria-invalid={offset === undefined}
                            aria-label="Go to offset"
                        />
                    </StripField>
                    <ToggleGroup
                        type="single"
                        value={show}
                        onValueChange={(next) => next && setShow(next)}
                        aria-label="Show"
                    >
                        <ToggleGroupItem value="hex">Hex</ToggleGroupItem>
                        <ToggleGroupItem value="text">Text</ToggleGroupItem>
                    </ToggleGroup>
                    <StripField label="Width">
                        <Select value={width} onValueChange={setWidth}>
                            <SelectTrigger aria-label="Bytes per row">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="8">8</SelectItem>
                                <SelectItem value="16">16</SelectItem>
                                <SelectItem value="32">32</SelectItem>
                            </SelectContent>
                        </Select>
                    </StripField>
                </>
            }
            main={
                <CodeSurface overflow="clip">
                    <CodeBlock
                        lines={lines}
                        tones={rows.map((_, i) =>
                            i === target || hitRows.has(i) ? 'added' : undefined,
                        )}
                    />
                </CodeSurface>
            }
            status={
                <>
                    {find.trim() && !search.hits.length ? (
                        <StatusNote tone="warning">{`“${find.trim()}” is not in the ${BYTES.length} bytes shown`}</StatusNote>
                    ) : (
                        <StatusNote>
                            {search.hits.length > 1
                                ? `Found ${search.hits.length} times · first at ${hex(selected[0])}`
                                : `Offset ${hex(selected[0])} · ${picked.length} bytes selected`}
                        </StatusNote>
                    )}
                    {offset === undefined ? (
                        <StatusNote tone="danger">
                            Go to needs an offset like 0x0010 or 16
                        </StatusNote>
                    ) : target >= rows.length ? (
                        <StatusNote tone="warning">
                            {`0x${offset.toString(16).toUpperCase()} is past the ${BYTES.length} bytes shown`}
                        </StatusNote>
                    ) : null}
                    <BarSpacer />
                    <StatusNote>512 KB</StatusNote>
                </>
            }
            inspectorLabel="Selection"
            inspector={
                <>
                    <InspectorSection title={`Selection · ${picked.length} bytes`}>
                        <KeyValue label="Offset">{hex(selected[0])}</KeyValue>
                        {picked.length === 4 ? (
                            <KeyValue label="Int32 LE">
                                {new DataView(Uint8Array.from(picked).buffer)
                                    .getInt32(0, true)
                                    .toLocaleString('en')}
                            </KeyValue>
                        ) : null}
                        <KeyValue label="Hex">
                            {picked.map((byte) => hex(byte).slice(2)).join(' ')}
                        </KeyValue>
                    </InspectorSection>
                    <InspectorSection title="File">
                        <KeyValue label="Type">ELF 64-bit executable</KeyValue>
                        <KeyValue label="Signature">7F 45 4C 46</KeyValue>
                        <KeyValue label="SHA-256">b1e4…09c2</KeyValue>
                    </InspectorSection>
                </>
            }
        />
    );
}
