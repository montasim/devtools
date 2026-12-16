import { BinaryIcon, Search01Icon } from '@hugeicons/core-free-icons';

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
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    drop: {
        icon: BinaryIcon,
        title: 'Drop any file',
        detail: 'See its bytes, type, signature and checksums. Nothing is uploaded.',
        action: 'Choose file',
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

const ROWS = [
    <>
        <Token kind="muted">00000000</Token>
        {'  '}
        <Token kind="number">7F 45 4C 46</Token>
        {' 02 01 01 00  00 00 00 00 00 00 00 00   '}
        <Token kind="muted">.ELF............</Token>
    </>,
    <>
        <Token kind="muted">00000010</Token>
        {'  02 00 3E 00 01 00 00 00  '}
        <Match selection="flat">C0 34 40 00</Match>
        {' 00 00 00 00   '}
        <Token kind="muted">..&gt;......4@.....</Token>
    </>,
    <>
        <Token kind="muted">00000020</Token>
        {'  40 00 00 00 00 00 00 00  E8 1A 00 00 00 00 00 00   '}
        <Token kind="muted">@...............</Token>
    </>,
    <>
        <Token kind="muted">00000030</Token>
        {'  00 00 00 00 40 00 38 00  09 00 40 00 1D 00 1C 00   '}
        <Token kind="muted">....@.8...@.....</Token>
    </>,
];

const HISTORY: HistorySeed[] = [
    { label: 'Open logo.png', kind: 'open', minutesAgo: 23 },
    { label: 'Go to 0x0400', kind: 'edit', minutesAgo: 20 },
    { label: 'SHA-256', kind: 'run', minutesAgo: 19 },
    { label: 'Copy the digest', kind: 'export', minutesAgo: 2 },
];

export function FilesHexPage({ title = 'Hex viewer', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const own = identity ? FILES_HEX_TOOLS[identity.id] : undefined;
    if (own)
        return (
            <ToolWorkspace
                history={[{ label: `Open ${own.file.name}`, kind: 'open', minutesAgo: 6 }]}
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
                    <Pane title={own.paneTitle} titleSize="xs" actions={<CopyButton />}>
                        <CodeSurface>
                            <CodeBlock lines={own.lines} numbered={false} />
                        </CodeSurface>
                    </Pane>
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
    if (identity?.id === 'hash-file')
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
                    />
                    <StripField label="Go to">
                        <Input width="fit" defaultValue="0x0000" aria-label="Go to offset" />
                    </StripField>
                    <ToggleGroup type="single" defaultValue="hex" aria-label="Show">
                        <ToggleGroupItem value="hex">Hex</ToggleGroupItem>
                        <ToggleGroupItem value="text">Text</ToggleGroupItem>
                    </ToggleGroup>
                    <StripField label="Width">
                        <Select defaultValue="16">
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
                    <CodeBlock lines={ROWS} />
                </CodeSurface>
            }
            status={
                <>
                    <StatusNote>Offset 0x18 · 4 bytes selected</StatusNote>
                    <BarSpacer />
                    <StatusNote>512 KB</StatusNote>
                </>
            }
            inspectorLabel="Selection"
            inspector={
                <>
                    <InspectorSection title="Selection · 4 bytes">
                        <KeyValue label="Offset">0x18</KeyValue>
                        <KeyValue label="Int32 LE">4,207,808</KeyValue>
                        <KeyValue label="Hex">C0 34 40 00</KeyValue>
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
