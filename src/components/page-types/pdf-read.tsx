import { useEffect, useState } from 'react';
import {
    BookOpen01Icon,
    DropletIcon,
    HighlighterIcon,
    LeftToRightListNumberIcon,
    MoreHorizontalIcon,
    Pdf01Icon,
    PlayIcon,
    Search01Icon,
    SignatureIcon,
    SquareLock01Icon,
    StopIcon,
    UserIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { PdfDocumentView } from '@/components/page-types/pdf-document-view';
import { FILE_LIMITS } from '@/lib/file-limits';
import { findInPages } from '@/lib/pdf-sample-text';
import { pdfPageLines, pdfPageTexts, pdfTextDocument } from '@/lib/pdf-text';
import { downloadText } from '@/lib/download';
import { bytesText } from '@/lib/recording';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { useChosenFiles } from '@/stores/chosen-files';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { PDF_READ_DEFAULT, PDF_READ_TOOLS } from '@/components/page-types/pdf-read-tools';
import { PdfReadNote } from '@/components/page-types/pdf-read-note';
import { PdfReportView } from '@/components/page-types/pdf-report-view';
import { usePdfRun } from '@/components/page-types/pdf-run';
import { PdfTextView } from '@/components/page-types/pdf-text-view';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { StatusNote } from '@/components/ui/code';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/typography';
import {
    BarSpacer,
    Canvas,
    InspectorSection,
    KeyValue,
    StripField,
    StripTitle,
    ZoomControl,
} from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import type { HistorySeed } from '@/lib/tool-history';
import { usePdfDocument, usePdfPaper } from '@/hooks/use-pdf-document';
import { pdfMessage } from '@/lib/pdf-view';

const PAGES = 12;

const REDACT_STEPS = [
    { label: 'Find the marked areas', seconds: 1 },
    { label: 'Rewrite the pages', seconds: 6, total: PAGES, unit: 'pages' },
    { label: 'Remove hidden text', seconds: 1.5 },
];

const REDACT_HISTORY: HistorySeed[] = [
    { label: 'Open contract.pdf', kind: 'open', minutesAgo: 2880 },
    { label: 'Mark 3 areas', kind: 'edit', minutesAgo: 2870 },
    { label: 'Mark the account number', kind: 'edit', minutesAgo: 22 },
    { label: 'Apply redaction', kind: 'run', minutesAgo: 7 },
];

const RAIL = [
    { label: 'Read', icon: BookOpen01Icon },
    { label: 'Redact', icon: SquareLock01Icon, marked: true },
    { label: 'Sign', icon: SignatureIcon },
    { label: 'Mark up', icon: HighlighterIcon },
    { label: 'Numbers', icon: LeftToRightListNumberIcon },
    { label: 'Watermark', icon: DropletIcon },
    { label: 'More', icon: MoreHorizontalIcon },
];

const textName = (name: string) => `${name.replace(/\.pdf$/i, '')}.txt`;

export function PdfReadPage({ title = 'Redact PDF', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const own = identity ? PDF_READ_TOOLS[identity.id] : undefined;
    const tool = own ?? PDF_READ_DEFAULT;
    const run = usePdfRun(state);
    const [turned, setTurned] = useState<{ file?: File; page: number }>({ page: 3 });
    const [marks, setMarks] = useState(4);
    const [scrub, setScrub] = useState(true);
    const [search, setFound] = useState<{ file?: File; hits: number[] } | null>(null);
    const [query, setQuery] = useState('Account no.');
    const [presenting, setPresenting] = useState(false);
    const toolId = identity?.id ?? 'pdf-read';
    const opened = useOpenedFiles(toolId)[0];
    const [read, setRead] = useState<{ file: File; texts: string[] | null }>();
    useEffect(() => {
        if (!opened) return;
        let current = true;
        void (toolId === 'pdf-to-text' ? pdfPageLines : pdfPageTexts)(opened).then(
            (texts) => current && setRead({ file: opened, texts }),
            () => current && setRead({ file: opened, texts: null }),
        );
        return () => {
            current = false;
        };
    }, [opened, toolId]);
    const found = search && search.file === opened ? search.hits : null;
    const foundTotal = found?.reduce((sum, count) => sum + count, 0) ?? 0;
    const reading = Boolean(opened) && read?.file !== opened;
    const unreadable = Boolean(opened) && read?.file === opened && read.texts === null;
    const texts = opened && read?.file === opened ? read.texts : undefined;
    const pdf = usePdfDocument(opened);
    const paper = usePdfPaper(pdf?.doc);
    const broken = pdf?.error;
    const total = opened ? (pdf?.doc?.numPages ?? texts?.length ?? 1) : PAGES;
    const page = Math.min(total, turned.file === opened ? turned.page : opened ? 1 : 3);
    const setPage = (next: number) => setTurned({ file: opened, page: next });
    const openFiles = (files: File[]) => {
        useChosenFiles.getState().choose(toolId, files);
        run.open();
    };
    const [section, setSection] = useState('Redact');
    const rail = RAIL.map((item) => ({
        ...item,
        active: item.label === section,
        onClick: () => setSection(item.label),
    }));
    const states: ToolStates = {
        drop: {
            icon: Pdf01Icon,
            title: 'Drop a PDF',
            detail: 'Password-protected files ask for the password here.',
            action: 'Choose PDF',
            limit: toolId === 'redact-pdf' ? FILE_LIMITS.redact : FILE_LIMITS.pdf,
            onChoose: () =>
                new Promise<boolean>((resolve) =>
                    pickFile((files) => {
                        openFiles(files);
                        resolve(true);
                    }),
                ),
            onUrl: (file) => openFiles([file]),
        },
        work: {
            title: tool.work,
            steps: own
                ? [
                      { label: 'Read the PDF', seconds: 1 },
                      { label: tool.verb, seconds: 4, total: PAGES, unit: 'pages' },
                      { label: 'Write the file', seconds: 1 },
                  ]
                : REDACT_STEPS,
        },
        error: broken
            ? { ...pdfMessage(broken), action: 'Choose another', onAction: run.open }
            : unreadable
              ? {
                    title: 'This PDF can’t be read',
                    detail: `${opened?.name ?? 'The file'} is damaged or password-protected. Try another copy of it.`,
                    action: 'Choose another',
                    onAction: run.open,
                }
              : {
                    title: 'This PDF needs a password',
                    detail: 'contract.pdf is protected. Enter its password to open it; it never leaves this device.',
                    action: 'Enter password',
                },
        warning: {
            title: 'Scanned pages',
            detail: 'Pages 4 to 6 are pictures of text, so their words can’t be selected or searched.',
        },
    };
    const history: HistorySeed[] = own
        ? [
              { label: 'Open contract.pdf', kind: 'open', minutesAgo: 40 },
              { label: tool.work, kind: 'run', minutesAgo: 7 },
          ]
        : REDACT_HISTORY;
    const shown = opened ? { file: opened, page, onPage: setPage } : undefined;
    return (
        <ToolWorkspace
            guide={{
                steps: [
                    'Choose a PDF. It opens on this device and is never uploaded.',
                    'Scroll through its pages, or use the arrows and the page box under the page. Type a page number and press Enter to jump to it.',
                    'Zoom with Fit, −, + and 100% in the status bar.',
                    ...(own
                        ? []
                        : ['Use the side panel to find text, find faces and manage marks.']),
                    `${tool.present ? 'Present' : 'Download'} from the task bar`,
                ],
                tip: 'Click a thumbnail on the left to go to that page.',
            }}
            fitPercent={75}
            history={history}
            state={
                unreadable || broken
                    ? 'error'
                    : opened
                      ? run.state === 'empty'
                          ? 'ready'
                          : run.state
                      : 'empty'
            }
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={
                opened && {
                    name: opened.name,
                    detail: pdf?.doc
                        ? `${total} pages · ${bytesText(opened.size)}`
                        : bytesText(opened.size),
                    icon: Pdf01Icon,
                    onRemove: () => useChosenFiles.getState().choose(toolId, []),
                }
            }
            canUndo
            optionsRight={!own}
            mainAction={
                tool.present
                    ? {
                          label: presenting ? 'Stop' : 'Present',
                          icon: presenting ? StopIcon : PlayIcon,
                          menuLabel: 'Present options',
                          items: [{ label: 'From this page' }, { label: 'From the start' }],
                          onClick: () => setPresenting(!presenting),
                      }
                    : {
                          label: 'Download',
                          menuLabel: 'Download options',
                          items: tool.text
                              ? [
                                    {
                                        label: 'Text',
                                        onSelect: () =>
                                            opened && texts
                                                ? downloadText(
                                                      textName(opened.name),
                                                      pdfTextDocument(texts).join('\n'),
                                                  )
                                                : undefined,
                                    },
                                ]
                              : [{ label: 'PDF' }, { label: 'Pages as images' }],
                      }
            }
            rail={rail}
            railLabel="PDF tools"
            sheetTitle={section}
            options={
                <>
                    <StripTitle>{section}</StripTitle>
                    <StripField label="Find">
                        <Input
                            icon={Search01Icon}
                            width="wide"
                            value={query}
                            onChange={(event) => {
                                setQuery(event.target.value);
                                setFound(null);
                            }}
                        />
                    </StripField>
                    <Button
                        size="sm"
                        disabled={Boolean(found) || !query.trim() || reading}
                        onClick={() => {
                            const hits = findInPages(query, texts ?? undefined);
                            const total = hits.reduce((sum, count) => sum + count, 0);
                            setFound({ file: opened, hits });
                            setMarks(marks + total);
                            const first = hits.findIndex((count) => count > 0);
                            if (first >= 0) setPage(Math.min(total, first + 1));
                        }}
                    >
                        {found ? (foundTotal ? `${foundTotal} found` : 'Not found') : 'Find all'}
                    </Button>
                    <Button size="sm" onClick={() => setMarks(marks + 2)}>
                        <HugeiconsIcon icon={UserIcon} />
                        Find faces
                    </Button>
                    <BarSpacer />
                </>
            }
            main={(size) =>
                broken ? (
                    <Canvas>{null}</Canvas>
                ) : tool.report ? (
                    <PdfReportView size={size} report={tool.report} shown={shown} />
                ) : tool.text ? (
                    <PdfTextView
                        size={size}
                        shown={shown}
                        text={
                            opened && texts
                                ? { name: textName(opened.name), lines: pdfTextDocument(texts) }
                                : tool.text
                        }
                    />
                ) : (
                    <PdfDocumentView
                        size={size}
                        page={page}
                        total={total}
                        onPage={setPage}
                        file={opened}
                        stamp={tool.stamp}
                        strip={!presenting}
                        hits={found ?? undefined}
                    />
                )
            }
            status={
                <>
                    <ZoomControl />
                    {tool.report || tool.text ? null : (
                        <Text size="inherit" tone="muted">
                            {presenting
                                ? `Presenting · page ${page} of ${total}`
                                : `Page ${page} of ${total}`}
                        </Text>
                    )}
                    <PdfReadNote stamp={tool.stamp} page={page} total={total} />
                    {own ? null : (
                        <Text size="inherit" tone="muted">
                            {marks} areas marked
                        </Text>
                    )}
                    <BarSpacer />
                    <StatusNote tone="success">
                        Choose {tool.present ? 'Present' : 'Download'} in the task bar
                    </StatusNote>
                    <Text size="inherit" tone="muted">
                        {[
                            tool.report || tool.text
                                ? ''
                                : opened
                                  ? (paper ?? '')
                                  : 'A4 · portrait',
                            `${total} ${total === 1 ? 'page' : 'pages'}`,
                            opened ? bytesText(opened.size) : '2.4 MB',
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </Text>
                </>
            }
            inspectorLabel="Redact"
            inspector={
                own ? undefined : (
                    <InspectorSection>
                        <KeyValue label="Marked">{marks} areas</KeyValue>
                        <Label kind="inline">
                            <Checkbox
                                checked={scrub}
                                onCheckedChange={(next) => setScrub(next === true)}
                            />
                            Remove hidden text and metadata
                        </Label>
                        <KeyValue label="Hidden text, metadata">
                            {scrub ? 'Removed when saved' : 'Kept in the saved PDF'}
                        </KeyValue>
                        <KeyValue label="Next">Download PDF</KeyValue>
                        <Button size="sm" disabled={!marks} onClick={() => setMarks(0)}>
                            Clear marks
                        </Button>
                    </InspectorSection>
                )
            }
        />
    );
}
