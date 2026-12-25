import { BinaryIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMemo, useState } from 'react';

import { FilesSavedPage } from '@/components/page-types/files-saved-page';
import { FILES_TOOL_SETUPS } from '@/components/page-types/files-tool-setups';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import {
    CodeBlock,
    CodeSurface,
    Match,
    Placeholder,
    StatusNote,
    Token,
} from '@/components/ui/code';
import { ControlRow } from '@/components/ui/figures';
import { FormField } from '@/components/ui/form-fields';
import { Input } from '@/components/ui/input';
import { ValidInput } from '@/components/ui/valid-input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer, InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { ArrowLeft01Icon, ArrowRight01Icon } from '@/lib/arrow-icons';
import { downloadBlob, downloadText } from '@/lib/download';
import { withPaths } from '@/lib/file-paths';
import { sizeText } from '@/lib/files-browse';
import { hexRows } from '@/lib/hex-dump';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { HEX_PAGE, type HexPage } from '@/tools/files/single';
import { useSavedReports } from '@/stores/saved-reports';
import { toolDefinition } from '@/tools/index';
import { t } from '@/lib/language';

const NO_VALUES: Record<string, ToolValue> = {};
const ID = 'hex-viewer';

const STATES: Omit<ToolStates, 'error'> = {
    drop: {
        icon: BinaryIcon,
        title: 'Drop any file',
        detail: 'See its bytes as hex and text. Nothing is uploaded.',
        action: 'Choose file',
        limit: 'Any file up to 10 GB',
    },
    work: { title: 'Reading bytes', steps: [{ label: 'Read the bytes', seconds: 1 }] },
    warning: { title: 'Large file', detail: 'Bytes are read a page at a time.' },
};

const hex = (value: number) => `0x${value.toString(16).toUpperCase().padStart(8, '0')}`;

export function HexViewerPage({ title = 'Hex viewer', tasks, state }: PageTypeProps) {
    const tool = toolDefinition(ID);
    const saved = useToolValuesStore((store) => store.tools[ID] ?? NO_VALUES);
    const set = useToolValuesStore((store) => store.set);
    const opened = useOpenedFiles(ID);
    const savedReport = useSavedReports((store) => store.reports[ID]);
    const file = opened[0];
    const items = useMemo(() => (file ? withPaths([file]) : undefined), [file]);
    const run = useToolRun(tool, items, saved);
    const page = (run.status === 'ready' ? run.result : run.previous) as HexPage | undefined;
    const [show, setShow] = useState('hex');
    const [width, setWidth] = useState('16');
    const text = (key: string, fallback: string) =>
        typeof saved[key] === 'string' ? String(saved[key]) : fallback;
    const address = text('address', '0');
    const query = text('query', '');
    const mode = text('mode', 'Hex');
    const order = text('order', 'Little-endian');
    const change = (next: Record<string, ToolValue>) =>
        Object.entries(next).forEach(([key, value]) => set(ID, key, value));
    const perRow = Number(width);
    const selected: [number, number] = page
        ? page.hit
            ? [page.hit.at - page.start, page.hit.at - page.start + page.hit.length]
            : [page.at - page.start, page.at - page.start + 1]
        : [0, 0];
    const rows = page ? hexRows(page.bytes, perRow, selected) : [];
    const lines = rows.map((row, index) => (
        <>
            <Token kind="muted">{hex((page?.start ?? 0) + index * perRow)}</Token>
            {'  '}
            {(show === 'hex' ? row.hex : row.text).map((part, at) =>
                part.match ? (
                    <Match key={at} selection="flat">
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
    const states: ToolStates = { ...STATES, error: runMessage(run) };
    const shownState =
        state && state !== 'ready'
            ? state
            : !file
              ? 'empty'
              : run.status === 'error'
                ? 'error'
                : run.status === 'work' && !page
                  ? 'work'
                  : 'ready';
    const end = page ? page.start + page.bytes.length : 0;
    const go = (offset: number) => change({ address: hex(Math.max(0, offset)), backwards: false });
    const picked = page ? page.bytes.slice(selected[0], selected[1]) : [];
    if (savedReport && !file)
        return <FilesSavedPage id={ID} saved={savedReport} title={title} tasks={tasks} />;
    return (
        <ToolWorkspace
            history={[{ label: 'Open the file', kind: 'open', minutesAgo: 1 }]}
            run={run}
            state={shownState}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name: file?.name ?? 'File',
                detail: page
                    ? `${sizeText(page.size / 1e6)} · ${page.type}`
                    : sizeText((file?.size ?? 0) / 1e6),
                icon: BinaryIcon,
                onRemove: () => change({ address: '0', query: '' }),
            }}
            canUndo
            guide={FILES_TOOL_SETUPS[ID]?.guide}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items:
                    page && tool
                        ? [
                              {
                                  label: 'Hex dump of this page (.txt)',
                                  onSelect: () =>
                                      downloadText(
                                          `${page.name}-${page.start.toString(16)}.txt`,
                                          `${tool.emailText(page)}\n`,
                                      ),
                              },
                              {
                                  label: 'Bytes of this page (.bin)',
                                  onSelect: () =>
                                      downloadBlob(
                                          `${page.name}-${page.start.toString(16)}.bin`,
                                          new Blob([Uint8Array.from(page.bytes)]),
                                      ),
                              },
                          ]
                        : [],
            }}
            sheetTitle="Details"
            options={
                <>
                    <Input
                        icon={Search01Icon}
                        width="full"
                        placeholder={
                            mode === 'Hex' ? t('Find bytes, like 7F 45 4C 46') : t('Find text')
                        }
                        aria-label={t('Find bytes or text')}
                        value={query}
                        onChange={(event) =>
                            change({ query: event.target.value, backwards: false })
                        }
                        aria-invalid={Boolean(page?.problem && query.trim())}
                    />
                    <FormField inline label="Search as">
                        <ToggleGroup
                            type="single"
                            value={mode}
                            onValueChange={(next) => next && change({ mode: next })}
                            aria-label={t('Search as')}
                        >
                            <ToggleGroupItem value="Hex">{t('Hex')}</ToggleGroupItem>
                            <ToggleGroupItem value="UTF-8 text">{t('Text')}</ToggleGroupItem>
                        </ToggleGroup>
                    </FormField>
                    <ControlRow>
                        <Button
                            size="sm"
                            disabled={!page?.hit}
                            onClick={() =>
                                page?.hit && change({ address: hex(page.hit.at), backwards: true })
                            }
                        >
                            <HugeiconsIcon icon={ArrowLeft01Icon} />
                            {t('Previous')}
                        </Button>
                        <Button
                            size="sm"
                            disabled={!page?.hit}
                            onClick={() =>
                                page?.hit &&
                                change({ address: hex(page.hit.at + 1), backwards: false })
                            }
                        >
                            {t('Next')}
                            <HugeiconsIcon icon={ArrowRight01Icon} />
                        </Button>
                    </ControlRow>
                    <FormField inline label="Go to">
                        <ValidInput
                            field={{ key: 'address', l: 'Go to offset', k: 'text' }}
                            problem={query.trim() ? undefined : page?.problem}
                            width="fit"
                            value={address}
                            onSave={(next) => change({ address: String(next), query: '' })}
                        />
                    </FormField>
                    <FormField inline label="Show">
                        <ToggleGroup
                            type="single"
                            value={show}
                            onValueChange={(next) => next && setShow(next)}
                            aria-label={t('Show')}
                        >
                            <ToggleGroupItem value="hex">{t('Hex')}</ToggleGroupItem>
                            <ToggleGroupItem value="text">{t('Text')}</ToggleGroupItem>
                        </ToggleGroup>
                    </FormField>
                    <FormField inline label="Bytes per row">
                        <Select value={width} onValueChange={setWidth}>
                            <SelectTrigger aria-label={t('Bytes per row')}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="8">8</SelectItem>
                                <SelectItem value="16">16</SelectItem>
                                <SelectItem value="32">32</SelectItem>
                            </SelectContent>
                        </Select>
                    </FormField>
                </>
            }
            main={
                page?.size === 0 ? (
                    <Placeholder tone="centered">
                        {page.name} {t('is empty: it has 0 bytes to show. Choose another file.')}
                    </Placeholder>
                ) : (
                    <CodeSurface overflow="clip">
                        <CodeBlock lines={lines} numbered={false} />
                    </CodeSurface>
                )
            }
            status={
                page && page.size > 0 ? (
                    <>
                        {page.problem ? (
                            <StatusNote tone="warning">{page.problem}</StatusNote>
                        ) : (
                            <StatusNote>
                                {page.hit
                                    ? t('Found at {{a}} · {{b}} bytes', {
                                          a: hex(page.hit.at),
                                          b: page.hit.length,
                                      })
                                    : t('Offset {{a}}', { a: hex(page.at) })}
                            </StatusNote>
                        )}
                        <BarSpacer />
                        <Button
                            size="sm"
                            variant="ghost"
                            disabled={page.start === 0}
                            onClick={() => go(page.start - HEX_PAGE)}
                        >
                            <HugeiconsIcon icon={ArrowLeft01Icon} />
                            {t('Previous page')}
                        </Button>
                        <StatusNote>
                            {t('{{a}}–{{b}} of {{c}} bytes', {
                                a: hex(page.start),
                                b: hex(Math.max(page.start, end - 1)),
                                c: page.size.toLocaleString('en-US'),
                            })}
                        </StatusNote>
                        <Button
                            size="sm"
                            variant="ghost"
                            disabled={end >= page.size}
                            onClick={() => go(page.start + HEX_PAGE)}
                        >
                            {t('Next page')}
                            <HugeiconsIcon icon={ArrowRight01Icon} />
                        </Button>
                    </>
                ) : undefined
            }
            inspectorLabel="Details"
            keepInspector
            inspector={
                page ? (
                    <>
                        <InspectorSection title={`At ${hex(page.hit?.at ?? page.at)}`}>
                            <KeyValue label="Bytes">
                                {picked
                                    .map((byte) => byte.toString(16).toUpperCase().padStart(2, '0'))
                                    .join(' ') || '—'}
                            </KeyValue>
                            {page.values.map((value) => (
                                <KeyValue key={value.label} label={value.label}>
                                    {value.value}
                                </KeyValue>
                            ))}
                        </InspectorSection>
                        <InspectorSection title="Read values as">
                            <ToggleGroup
                                type="single"
                                value={order}
                                onValueChange={(next) => next && change({ order: next })}
                                aria-label={t('Byte order')}
                            >
                                <ToggleGroupItem value="Little-endian">
                                    {t('Little-endian')}
                                </ToggleGroupItem>
                                <ToggleGroupItem value="Big-endian">
                                    {t('Big-endian')}
                                </ToggleGroupItem>
                            </ToggleGroup>
                        </InspectorSection>
                        <InspectorSection title="File">
                            <KeyValue label="Type">{page.type}</KeyValue>
                            <KeyValue label="Size">
                                {t('{{a}} bytes', { a: page.size.toLocaleString('en-US') })}
                            </KeyValue>
                        </InspectorSection>
                    </>
                ) : undefined
            }
        />
    );
}
