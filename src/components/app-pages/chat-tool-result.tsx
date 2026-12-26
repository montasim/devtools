import {
    ArrowDown01Icon,
    ArrowUp01Icon,
    CheckmarkCircle02Icon,
    Copy01Icon,
    Download04Icon,
    LinkSquare02Icon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';

import { imageToolSetup } from '@/components/page-types/image-tool-setups';
import { pdfToolSetup } from '@/components/page-types/pdf-tool-setups';
import { SEC_TOOL_PAGES } from '@/components/page-types/sec-tool-setups';
import { Button } from '@/components/ui/button';
import { ChatLayout, ChatSetting, ChatShimmer, ChatText } from '@/components/ui/chat';
import { ChatPictures } from '@/components/ui/chat-pictures';
import { ChatTook } from '@/components/ui/chat-took';
import { DiffLines } from '@/components/ui/diff-lines';
import { MenuButton } from '@/components/ui/workspace';
import { sentenceOf, useToolRun } from '@/hooks/use-tool-run';
import { ArrowRight02Icon } from '@/lib/arrow-icons';
import { saveView } from '@/lib/data-saves';
import { dataView } from '@/lib/data-views';
import { opensWorkbooks } from '@/lib/open-workbook';
import { isDiffTool } from '@/lib/diff-look';
import { DOCUMENT_KINDS, documentAction, saveDocument } from '@/lib/document-export';
import { downloadText } from '@/lib/download';
import { downloadResult } from '@/lib/result-downloads';
import { missingFormats } from '@/lib/download-formats';
import { withPaths } from '@/lib/file-paths';
import { designDownloads, svgFile } from '@/lib/design-downloads';
import { filesDownloads } from '@/lib/files-downloads';
import { mediaDownloads } from '@/lib/media-downloads';
import { keepChatResult } from '@/lib/chat-media';
import { imageDownloads, madeFiles } from '@/lib/image-downloads';
import { pdfDownloads, pdfFiles } from '@/lib/pdf-downloads';
import { fillTool } from '@/lib/fill-tool';
import { pageLayoutOf } from '@/lib/page-layout';
import { choiceLabel, enumValues, specsOf } from '@/lib/settings-from-words';
import { downloadTextAs } from '@/lib/shown-result';
import type { AnyTool } from '@/tools';
import { fieldShown, pretty, settingsFor } from '@/lib/tool-settings';
import { byteLabel } from '@/lib/text-counts';
import { designPicture, isDesignPicture } from '@/tools/design/pictures';
import { optionsOf } from '@/tools/define';
import { isImageTool } from '@/tools/images/index';
import { isMediaTool } from '@/tools/media/index';
import type { MediaMade } from '@/tools/media/report';
import { isPdfTool } from '@/tools/pdf/index';
import type { PdfResult } from '@/tools/pdf/report';
import { sizeOf, type ImageResult } from '@/tools/images/report';
import { t } from '@/lib/language';

const MOST_SHOWN = 50_000;
const NO_VALUES: Record<string, string | number | boolean> = {};

const shownValue = (value: unknown) =>
    Array.isArray(value) ? value.join(', ') : typeof value === 'object' ? '…' : String(value);

function shownSettings(
    tool: AnyTool,
    chosen: Record<string, string | number | boolean>,
): [string, unknown][] {
    const fields = settingsFor(tool.id, '')?.f ?? [];
    const specs = specsOf(tool.options);
    return fields
        .filter((field) => field.k !== 'canvas' && fieldShown(field, fields, chosen))
        .flatMap((field): [string, unknown][] => {
            const value = chosen[field.key];
            if (value === undefined || value === '') return [];
            if (typeof value === 'boolean') return [[field.l, value ? 'On' : 'Off']];
            if (field.k === 'choice')
                return [
                    [
                        field.l,
                        pretty(
                            choiceLabel(field, enumValues(specs[field.key] ?? {}), String(value)),
                        ),
                    ],
                ];
            return [[field.l, `${shownValue(value)}${field.u ? ` ${field.u}` : ''}`]];
        });
}

export function ChatToolResult({
    tool,
    name,
    text,
    files,
    source,
    values = NO_VALUES,
    compact,
    message,
    onOpen,
}: {
    tool: AnyTool;
    name: string;
    text: string;
    files?: File[];
    source?: string;
    values?: Record<string, string | number | boolean>;
    compact?: boolean;
    message?: string;
    onOpen?: (toolId: string) => void;
}) {
    const navigate = useNavigate();
    const picture = isImageTool(tool.id);
    const pdf = isPdfTool(tool.id);
    const media = isMediaTool(tool.id);
    const chosen = optionsOf(tool.options, values) as Record<string, string | number | boolean>;
    const design = isDesignPicture(tool.id);
    const used: [string, unknown][] =
        picture || design || pdf || media
            ? shownSettings(tool, compact ? values : chosen)
            : settingsFor(tool.id, '')?.f.length
              ? shownSettings(tool, chosen)
              : Object.entries(chosen);
    const items = useMemo(
        () =>
            files
                ? withPaths(
                      picture
                          ? files.slice(0, imageToolSetup(tool.id).most)
                          : pdf
                            ? files.slice(0, pdfToolSetup(tool.id).most)
                            : files,
                  )
                : undefined,
        [files, picture, pdf, tool.id],
    );
    const beside = Boolean(compact && (picture || pdf || media));
    const [allowed, setAllowed] = useState(tool.effects !== 'network');
    const input = media ? files : items;
    const run = useToolRun(beside || !allowed ? undefined : tool, input ?? text, values);
    const made =
        picture && run.status === 'ready' ? (run.result as unknown as ImageResult) : undefined;
    const madePdf =
        pdf && run.status === 'ready' ? (run.result as unknown as PdfResult) : undefined;
    const madeMedia =
        media && run.status === 'ready' ? (run.result as unknown as MediaMade) : undefined;
    const drawing = useMemo(() => {
        if (!design || run.status !== 'ready') return undefined;
        const { svg, width, height } = designPicture(tool.id, run.options);
        const blob = svgFile(tool.id, svg);
        return { name: blob.name, blob, note: sizeOf(width, height) };
    }, [design, tool.id, run.status, run.options]);
    const madePictures = useMemo(
        () =>
            (made && made.shown === undefined ? made.files : [])
                .filter((file) => !file.source)
                .map((file) => ({
                    name: file.name,
                    blob: file.blob,
                    note: `${sizeOf(file.width, file.height)}, ${byteLabel(file.blob.size)}`,
                })),
        [made],
    );
    useEffect(() => {
        if (!message || beside || !(picture || design || pdf || media)) return;
        keepChatResult(
            message,
            run.status === 'work'
                ? 'work'
                : made
                  ? () => madeFiles(made)
                  : madePdf
                    ? () => pdfFiles(madePdf)
                    : madeMedia
                      ? () =>
                            madeMedia.files.map(
                                ({ name, blob }) => new File([blob], name, { type: blob.type }),
                            )
                      : drawing
                        ? () => [
                              new File([drawing.blob], drawing.name, { type: drawing.blob.type }),
                          ]
                        : undefined,
            'card',
        );
    }, [
        message,
        beside,
        picture,
        design,
        pdf,
        media,
        run.status,
        made,
        madePdf,
        madeMedia,
        drawing,
    ]);
    const pictures = drawing ? [drawing] : madePictures;
    const [began] = useState(() => performance.now());
    const [copied, setCopied] = useState(false);
    const [failed, setFailed] = useState('');
    const [settingsOpen, setSettingsOpen] = useState(true);
    const resultBox = useRef<HTMLSpanElement>(null);
    const ready = run.status === 'ready' ? String(tool.emailText(run.result)) : '';
    const document = DOCUMENT_KINDS[tool.id]?.html ? ready : '';
    const shown = document ? '' : ready;
    const start = shown.length > MOST_SHOWN ? `${shown.slice(0, MOST_SHOWN)}…` : shown;
    const open = () => {
        fillTool(tool.id, text, values);
        if (onOpen) onOpen(tool.id);
        else void navigate({ to: '/tools/$toolId', params: { toolId: tool.id } });
    };
    const settings = used.length ? (
        <>
            <Button
                variant="ghost"
                size="sm"
                aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen(!settingsOpen)}
            >
                {t('Settings ·')} {used.length}
                <HugeiconsIcon icon={settingsOpen ? ArrowUp01Icon : ArrowDown01Icon} />
            </Button>
            {settingsOpen ? (
                <ChatLayout kind="actions">
                    {used.map(([key, value]) => (
                        <ChatSetting key={key} words={key} arrow={ArrowRight02Icon}>
                            <ChatText kind="strong">{shownValue(value)}</ChatText>
                        </ChatSetting>
                    ))}
                </ChatLayout>
            ) : null}
        </>
    ) : null;
    const watched = (done: unknown) => {
        setFailed('');
        if (done instanceof Promise) done.catch((error: unknown) => setFailed(sentenceOf(error)));
    };
    const asText = (label: string) => () =>
        void downloadTextAs(name, label, shown, resultBox.current);
    const ownDownloads = (tool.downloads.length ? tool.downloads : ['Text']).map((label) => ({
        label,
        onSelect: () => {
            if (run.status === 'ready' && opensWorkbooks(tool.id)) {
                const made = (run.result as { output?: string }).output ?? shown;
                const kind = dataView(tool.id, chosen, made);
                const saving = saveView(tool.id, kind, label, name, made, { ...chosen, text });
                if (saving) return watched(saving);
                if (label === 'CSV') return downloadResult(name, label, made, made);
            }
            const file =
                run.status === 'ready'
                    ? SEC_TOOL_PAGES[tool.id]?.files?.[label]?.(run.result)
                    : undefined;
            if (file) return downloadText(file.name, file.text, file.type);
            if (label === 'JSON' && run.status === 'ready')
                return downloadResult(name, label, run.result, shown);
            return asText(label)();
        },
    }));
    const fileDownloads =
        items && run.status === 'ready'
            ? (made
                  ? imageDownloads(tool.id, made, items[0]?.file)
                  : madePdf
                    ? pdfDownloads(tool.id, madePdf, Number(chosen.dpi) || 150)
                    : madeMedia
                      ? mediaDownloads(tool.id, madeMedia)
                      : filesDownloads(
                            tool.id,
                            run.result,
                            items,
                            (result) => tool.emailText(result),
                            chosen,
                        )
              ).map((item) => ({ label: item.label, onSelect: () => watched(item.run()) }))
            : undefined;
    const designed = design
        ? designDownloads(tool.id, ready, run.options).map((item) => ({
              label: item.label,
              onSelect: () => void item.run(),
          }))
        : undefined;
    const downloads = fileDownloads ??
        designed ?? [
            ...ownDownloads,
            ...missingFormats(ownDownloads.map((item) => item.label)).map((label) => ({
                label,
                onSelect: asText(label),
            })),
        ];
    if (beside)
        return (
            <>
                <ChatText kind="strong">
                    {t('{{a}} · open with your {{b}}{{c}}', {
                        a: name,
                        b: picture ? 'picture' : 'file',
                        c: items?.length === 1 ? '' : 's',
                    })}
                </ChatText>
                {settings}
            </>
        );
    if (!allowed)
        return (
            <>
                <ChatText kind="strong">{`Run ${name}?`}</ChatText>
                <ChatText kind="muted">
                    {t('It sends a request over the network with the settings below.')}
                </ChatText>
                {settings}
                <ChatLayout kind="actions">
                    <Button size="sm" variant="primary" onClick={() => setAllowed(true)}>
                        {t('Send request')}
                    </Button>
                    <Button size="sm" onClick={open}>
                        <HugeiconsIcon icon={LinkSquare02Icon} />
                        {t('Open in')} {name}
                    </Button>
                </ChatLayout>
            </>
        );
    if (run.status === 'work' || run.status === 'empty')
        return (
            <ChatShimmer>
                {run.stage ?? t('Running {{a}} on this device…', { a: name })}
            </ChatShimmer>
        );
    const consent = run.error?.action?.ask ? run.error.action : undefined;
    if (consent)
        return (
            <>
                <ChatText kind="strong">{t(run.error?.title)}</ChatText>
                <ChatText kind="muted">{t(run.error?.detail)}</ChatText>
                <ChatLayout kind="actions">
                    <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                            consent.run();
                            run.retry();
                        }}
                    >
                        <HugeiconsIcon icon={Download04Icon} />
                        {t(consent.label)}
                    </Button>
                </ChatLayout>
            </>
        );
    if (run.status === 'error')
        return (
            <>
                <ChatText kind="muted">
                    {t('{{a}} couldn’t run: {{b}}. {{c}}', {
                        a: name,
                        b: run.error?.title ?? 'something went wrong',
                        c: run.error?.detail ?? '',
                    })}
                </ChatText>
                <ChatLayout kind="actions">
                    <Button size="sm" variant="primary" onClick={open}>
                        <HugeiconsIcon icon={LinkSquare02Icon} />
                        {t('Open in')} {name}
                    </Button>
                </ChatLayout>
            </>
        );
    return (
        <>
            <ChatLayout>
                <ChatText kind="brand">
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} />
                </ChatText>
                <ChatText kind="strong">
                    {items
                        ? compact
                            ? t('{{a}} · ran on {{b}}', {
                                  a: name,
                                  b: items.length === 1 ? 'your file' : 'your files',
                              })
                            : t('Done: {{a}} on {{b}}', {
                                  a: name,
                                  b:
                                      items.length === 1
                                          ? (items[0]?.path ?? 'your file')
                                          : `${items.length} files`,
                              })
                        : tool.input === 'none'
                          ? compact
                              ? t('{{a}} · ran', { a: name })
                              : t('Done: {{a}}', { a: name })
                          : compact
                            ? t('{{a}} · ran on {{b}}', {
                                  a: name,
                                  b: source ? 'your file' : 'your text',
                              })
                            : t('Done: {{a}} on {{b}}', { a: name, b: source ?? 'your text' })}
                </ChatText>
                <ChatText kind="spacer" />
                <ChatTook since={began} />
            </ChatLayout>
            {settings}
            {compact ? null : (
                <>
                    {pictures.length ? <ChatPictures pictures={pictures} /> : null}
                    {made && pictures.length ? (
                        <ChatText kind="muted-sm">
                            {made.status.filter(Boolean).join(' · ')}
                        </ChatText>
                    ) : shown ? (
                        <ChatText kind="result" ref={resultBox}>
                            {isDiffTool(tool.id) ? (
                                <DiffLines lines={start.split('\n')} numbered={false} wrap />
                            ) : (
                                start
                            )}
                        </ChatText>
                    ) : null}
                    {shown.length > MOST_SHOWN ? (
                        <ChatText kind="muted-sm">
                            {t('Only the start is shown here. Copy and Download have all of it.')}
                        </ChatText>
                    ) : null}
                    {failed ? (
                        <ChatText kind="muted-sm">{t(`Couldn’t download · ${failed}`)}</ChatText>
                    ) : null}
                    <ChatLayout kind="actions">
                        <Button size="sm" onClick={open}>
                            <HugeiconsIcon icon={LinkSquare02Icon} />
                            {t('Open in')} {name}
                        </Button>
                        {shown && (drawing || !pictures.length) ? (
                            <Button
                                size="sm"
                                aria-label={copied ? t('Copied') : t('Copy')}
                                onClick={() =>
                                    void navigator.clipboard
                                        ?.writeText(shown)
                                        .then(() => setCopied(true))
                                        .catch(() => setCopied(false))
                                }
                            >
                                <HugeiconsIcon icon={copied ? Tick02Icon : Copy01Icon} />
                            </Button>
                        ) : null}
                        {document
                            ? tool.downloads.map((label) => (
                                  <Button
                                      key={label}
                                      size="sm"
                                      variant="primary"
                                      onClick={() =>
                                          saveDocument(label, {
                                              title: name,
                                              typed: text,
                                              output: document,
                                              kind: DOCUMENT_KINDS[tool.id],
                                              layout: pageLayoutOf(tool.id, chosen),
                                          })
                                      }
                                  >
                                      <HugeiconsIcon icon={Download04Icon} />
                                      {documentAction(label)}
                                  </Button>
                              ))
                            : null}
                        {shown ? (
                            <MenuButton
                                label="Download"
                                menuLabel="Download options"
                                icon={Download04Icon}
                                items={downloads}
                            />
                        ) : null}
                    </ChatLayout>
                </>
            )}
        </>
    );
}
