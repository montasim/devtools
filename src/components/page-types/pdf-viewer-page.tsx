import { useState } from 'react';
import { Pdf01Icon, PlayIcon } from '@hugeicons/core-free-icons';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { PdfPassword } from '@/components/page-types/pdf-password';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { StatusNote } from '@/components/ui/code';
import { PdfPages, PdfSlides, PdfThumb } from '@/components/ui/document-preview';
import { PageThumb } from '@/components/ui/pages';
import { FoundWords } from '@/components/ui/pdf-marks';
import { Text } from '@/components/ui/typography';
import {
    BarSpacer,
    Canvas,
    InspectorSection,
    KeyValue,
    ThumbGrid,
    ZoomControl,
} from '@/components/ui/workspace';
import { useDroppedFiles } from '@/hooks/use-dropped-files';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { usePdfPaper } from '@/hooks/use-pdf-document';
import { usePdfFiles } from '@/hooks/use-pdf-files';
import { usePdfSearch } from '@/hooks/use-pdf-search';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { downloadBlob } from '@/lib/download';
import { FILE_LIMITS } from '@/lib/file-limits';
import { pdfMessage } from '@/lib/pdf-view';
import { byteLabel } from '@/lib/text-counts';
import { useChosenFiles } from '@/stores/chosen-files';
import { useToolValuesStore } from '@/stores/tool-values';
import { t } from '@/lib/language';

const ACCEPT = 'application/pdf,.pdf';

export function PdfViewerPage({ id, title, tasks, state }: PageTypeProps & { id: string }) {
    const presents = id === 'pdf-presentation-mode';
    const query = useToolValuesStore((store) => String(store.tools[id]?.query ?? ''));
    const given = useOpenedFiles(id);
    const opened = usePdfFiles(given);
    const [file] = opened.files;
    const doc = opened.docs[0]?.doc;
    const paper = usePdfPaper(doc);
    const total = doc?.numPages ?? 0;
    const [turned, setTurned] = useState<{ file?: File; page: number }>({ page: 1 });
    const [at, setAt] = useState(0);
    const [presenting, setPresenting] = useState(false);
    const { found, searched } = usePdfSearch(presents ? undefined : doc, query);
    const page = turned.file === file ? turned.page : 1;
    const setPage = (next: number) => setTurned({ file, page: next });
    const current = found.length ? Math.min(at, found.length - 1) : 0;
    const go = (to: number) => {
        const next = (to + found.length) % found.length;
        setAt(next);
        const first = found[next]?.[0];
        if (first) setPage(first.page + 1);
    };
    const open = ([picked]: File[]) => {
        if (picked) useChosenFiles.getState().choose(id, [picked]);
        setAt(0);
    };
    const choose = () =>
        new Promise<boolean>((resolve) =>
            pickFile(
                (picked) => {
                    open(picked);
                    resolve(true);
                },
                false,
                ACCEPT,
            ),
        );
    const states: ToolStates = {
        drop: {
            icon: Pdf01Icon,
            title: 'Drop a PDF',
            detail: 'It stays on this device.',
            action: 'Choose PDF',
            limit: FILE_LIMITS.pdf,
            onFiles: open,
            onChoose: choose,
            onUrl: (picked) => open([picked]),
        },
        work: { title: 'Opening the PDF', steps: [{ label: 'Opening the PDF', seconds: 1 }] },
        error: {
            ...pdfMessage(opened.broken),
            action: 'Choose another',
            onAction: () => void choose(),
        },
        warning: { title: 'Check the PDF', detail: 'Some of its pages can’t be shown.' },
    };
    const shown =
        state && state !== 'ready' ? state : !file ? 'empty' : opened.broken ? 'error' : 'ready';
    useDroppedFiles(shown !== 'empty', open);
    const name = title ?? id;
    const usable = Boolean(doc) && !opened.locked;
    return (
        <ToolWorkspace
            history={[]}
            state={shown}
            states={states}
            title={name}
            tasks={tasks ?? [{ label: name }]}
            file={
                file
                    ? {
                          name: file.name,
                          detail: [
                              total ? `${total} ${total === 1 ? 'page' : 'pages'}` : '',
                              byteLabel(file.size),
                          ]
                              .filter(Boolean)
                              .join(' · '),
                          icon: Pdf01Icon,
                          onRemove: () => undefined,
                      }
                    : undefined
            }
            fitPercent={75}
            settingsFirst
            keepInspector
            guide={{
                steps: presents
                    ? [
                          'Drop a PDF, or choose one from your device',
                          'Choose Present. It fills the screen, starting from the page you are on',
                          'Go on with a click, Space or the right arrow. The left arrow goes back',
                          'Press Escape to stop',
                      ]
                    : [
                          'Drop a PDF, or choose one from your device',
                          'Scroll, type a page number in the box under the page, or choose a page under Go to page',
                          'Type in Find text: every match is marked, and the arrows go through them',
                      ],
                tip: 'A locked PDF asks for its password. Nothing is uploaded.',
            }}
            mainAction={
                presents
                    ? {
                          label: 'Present',
                          icon: PlayIcon,
                          menuLabel: 'Present options',
                          disabled: !usable,
                          onClick: () => setPresenting(true),
                          items: [
                              { label: 'From this page', onSelect: () => setPresenting(true) },
                              {
                                  label: 'From the start',
                                  onSelect: () => {
                                      setPage(1);
                                      setPresenting(true);
                                  },
                              },
                          ],
                      }
                    : {
                          label: 'Download',
                          menuLabel: 'Download options',
                          disabled: !file,
                          items: [
                              {
                                  label: 'PDF (.pdf)',
                                  onSelect: () =>
                                      file ? downloadBlob(file.name, file) : undefined,
                              },
                          ],
                      }
            }
            main={() => {
                if (opened.locked)
                    return (
                        <PdfPassword
                            key={opened.locked.name}
                            name={opened.locked.name}
                            problem={opened.problem}
                            busy={opened.busy}
                            onOpen={(password) => void opened.unlock(password)}
                        />
                    );
                if (!file || opened.broken) return <Canvas>{null}</Canvas>;
                return (
                    <>
                        <PdfPages
                            file={file}
                            page={page}
                            onPage={setPage}
                            layer={
                                found.length
                                    ? (number) => {
                                          const hits = found.flatMap((match, index) =>
                                              match
                                                  .filter((area) => area.page === number - 1)
                                                  .map((area) => ({ area, index })),
                                          );
                                          return (
                                              <FoundWords
                                                  hits={hits.map(({ area }) => area)}
                                                  current={hits.map(
                                                      ({ index }) => index === current,
                                                  )}
                                              />
                                          );
                                      }
                                    : undefined
                            }
                        />
                        {presenting ? (
                            <PdfSlides
                                file={file}
                                page={page}
                                total={total}
                                onPage={setPage}
                                onClose={() => setPresenting(false)}
                            />
                        ) : null}
                    </>
                );
            }}
            status={
                usable ? (
                    <>
                        <ZoomControl />
                        <StatusNote>{t('Page {{a}} of {{b}}', { a: page, b: total })}</StatusNote>
                        <BarSpacer />
                        <StatusNote>{paper ?? ''}</StatusNote>
                    </>
                ) : undefined
            }
            inspectorLabel="Details"
            inspector={
                usable && file ? (
                    <>
                        {query.trim() && !presents ? (
                            <InspectorSection title="Matches">
                                {found.length ? (
                                    <>
                                        <KeyValue label="Match">
                                            {`${current + 1} of ${found.length}`}
                                        </KeyValue>
                                        <Button size="sm" onClick={() => go(current + 1)}>
                                            {t('Next match')}
                                        </Button>
                                        <Button size="sm" onClick={() => go(current - 1)}>
                                            {t('Previous match')}
                                        </Button>
                                    </>
                                ) : (
                                    <Text size="xs" tone="muted">
                                        {searched
                                            ? t('Not found. Scanned pages have no words to search.')
                                            : t('Searching')}
                                    </Text>
                                )}
                            </InspectorSection>
                        ) : null}
                        <InspectorSection title="Go to page">
                            <ThumbGrid columns={3} gap="md">
                                {Array.from({ length: total }, (_, index) => index + 1).map(
                                    (number) => (
                                        <PageThumb
                                            key={number}
                                            number={number}
                                            size="fill"
                                            selected={number === page}
                                            onSelect={() => setPage(number)}
                                            preview={<PdfThumb file={file} number={number} />}
                                        />
                                    ),
                                )}
                            </ThumbGrid>
                        </InspectorSection>
                        <InspectorSection title="Document">
                            <KeyValue label="Pages">{String(total)}</KeyValue>
                            <KeyValue label="Paper">{paper ?? ''}</KeyValue>
                            <KeyValue label="Size">{byteLabel(file.size)}</KeyValue>
                        </InspectorSection>
                    </>
                ) : undefined
            }
        />
    );
}
