import { PdfFormDetails } from '@/components/page-types/pdf-form-details';
import { PdfMarkDetails } from '@/components/page-types/pdf-mark-details';
import { PdfRedactDetails } from '@/components/page-types/pdf-redact-details';
import { PdfSignDetails } from '@/components/page-types/pdf-sign-details';
import type { PdfToolSetup } from '@/components/page-types/pdf-tool-setups';
import { Button } from '@/components/ui/button';
import { ImageRows } from '@/components/ui/image-stage';
import { Text } from '@/components/ui/typography';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { areaAt, type PdfMarks } from '@/hooks/use-pdf-marks';
import { movedTo } from '@/hooks/use-pdf-order';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import type { PdfDocument } from '@/lib/pdf-view';
import { byteLabel } from '@/lib/text-counts';
import { settingsFor } from '@/lib/tool-settings';
import type { PdfMark, PdfMarkKind } from '@/tools/pdf/options';
import type { PdfResult } from '@/tools/pdf/report';
import { t } from '@/lib/language';

export function PdfToolDetails({
    id,
    setup,
    files,
    doc,
    result,
    kind,
    marks,
    more,
    page,
    stamp,
    scans,
    showForm,
    onMore,
    onPage,
    onStamp,
    onScans,
    onFiles,
    onAdd,
}: {
    id: string;
    setup: PdfToolSetup;
    files: File[];
    doc?: PdfDocument;
    result?: PdfResult;
    kind?: PdfMarkKind;
    marks: PdfMarks;
    more: Partial<PdfMark>;
    page: number;
    stamp?: { picture?: File };
    scans?: boolean;
    showForm: boolean;
    onMore: (more: Partial<PdfMark>) => void;
    onPage: (page: number) => void;
    onStamp: (picture: File) => void;
    onScans: () => void;
    onFiles: (files: File[]) => void;
    onAdd: () => void;
}) {
    const [file] = files;
    const plain = ['report', 'words'].includes(setup.view) || !settingsFor(id, '')?.f.length;
    const editing = id === 'pdf-editor' || id === 'pdf-studio';
    return (
        <>
            {stamp ? (
                <InspectorSection title="Picture">
                    <Button
                        size="sm"
                        onClick={() =>
                            pickFile(
                                ([picture]) => {
                                    if (picture) onStamp(picture);
                                },
                                false,
                                'image/*',
                            )
                        }
                    >
                        {stamp.picture?.name ?? t('Choose image')}
                    </Button>
                </InspectorSection>
            ) : null}
            {id === 'redact-pdf' && doc ? (
                <PdfRedactDetails doc={doc} marks={marks} onPage={onPage} />
            ) : null}
            {kind === 'Signature' ? (
                <PdfSignDetails marks={marks} more={more} onMore={onMore} />
            ) : null}
            {kind === 'Image' ? (
                <InspectorSection title="Picture">
                    <Button
                        size="sm"
                        onClick={() =>
                            pickFile(
                                ([picture]) => {
                                    if (!picture) return;
                                    marks.change({ pictures: [...marks.pictures, picture] });
                                    onMore({ asset: marks.pictures.length });
                                },
                                false,
                                'image/*',
                            )
                        }
                    >
                        {more.asset === undefined
                            ? t('Choose image')
                            : (marks.pictures[more.asset]?.name ?? t('Choose image'))}
                    </Button>
                    <Text size="xs" tone="muted">
                        {t('Then click the page where it goes.')}
                    </Text>
                </InspectorSection>
            ) : null}
            {setup.view === 'marks' && kind ? (
                <PdfMarkDetails
                    marks={marks}
                    kind={kind}
                    page={page}
                    onPage={onPage}
                    onAdd={
                        kind === 'Pen' ||
                        kind === 'Edit text' ||
                        (kind === 'Image' && more.asset === undefined)
                            ? undefined
                            : () => marks.add(kind, page - 1, areaAt(kind, 0.35, 0.5), more)
                    }
                />
            ) : null}
            {editing ? (
                <InspectorSection title={t('Page {{a}}', { a: page })}>
                    <Button
                        size="sm"
                        onClick={() =>
                            marks.change({
                                turns: {
                                    ...marks.turns,
                                    [page - 1]: ((marks.turns[page - 1] ?? 0) + 90) % 360,
                                },
                            })
                        }
                    >
                        {t('Turn right')}
                    </Button>
                    {marks.turns[page - 1] ? (
                        <KeyValue label="Turned">
                            {t('{{a}}° in the result', { a: marks.turns[page - 1] })}
                        </KeyValue>
                    ) : null}
                    {marks.crops[page - 1] ? (
                        <Button
                            size="sm"
                            onClick={() =>
                                marks.change({
                                    crops: Object.fromEntries(
                                        Object.entries(marks.crops).filter(
                                            ([key]) => key !== String(page - 1),
                                        ),
                                    ),
                                })
                            }
                        >
                            {t('Remove the crop')}
                        </Button>
                    ) : null}
                </InspectorSection>
            ) : null}
            {showForm && file ? <PdfFormDetails file={file} marks={marks} /> : null}
            {scans ? (
                <InspectorSection title="Scanned pages">
                    <Button size="sm" onClick={onScans}>
                        {t('Read scanned pages')}
                    </Button>
                </InspectorSection>
            ) : null}
            {result?.sections.map((section) => (
                <InspectorSection key={section.title} title={section.title}>
                    {section.facts.map(([label, value]) => (
                        <KeyValue key={label} label={label}>
                            {value}
                        </KeyValue>
                    ))}
                </InspectorSection>
            ))}
            {doc && file && setup.most === 1 && plain && !result?.sections.length ? (
                <InspectorSection title="Document">
                    <KeyValue label="Pages">{String(doc.numPages)}</KeyValue>
                    <KeyValue label="Size">{byteLabel(file.size)}</KeyValue>
                </InspectorSection>
            ) : null}
            {setup.most > 1 ? (
                <InspectorSection title={t('Files · {{a}}', { a: files.length })}>
                    <ImageRows
                        rows={files.map((one, index) => ({
                            key: `${index}:${one.name}`,
                            name: one.name,
                            detail: byteLabel(one.size),
                        }))}
                        ordered
                        onMove={(from, to) => onFiles(movedTo(files, from, to))}
                        onRemove={(index) => onFiles(files.filter((_, other) => other !== index))}
                        onAdd={files.length < setup.most ? onAdd : undefined}
                    />
                </InspectorSection>
            ) : null}
        </>
    );
}
