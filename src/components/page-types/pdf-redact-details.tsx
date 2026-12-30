import { useState } from 'react';
import { Search01Icon, UserIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StripBar } from '@/components/ui/work-card';
import { Text } from '@/components/ui/typography';
import { InspectorSection } from '@/components/ui/workspace';
import type { PdfMarks } from '@/hooks/use-pdf-marks';
import { allowModels, missingModels } from '@/lib/model-consent';
import type { PdfDocument } from '@/lib/pdf-view';
import { FACE_NEED } from '@/tools/images/model-needs';
import { count } from '@/tools/images/report';
import type { FoundArea } from '@/tools/pdf/find';
import type { PdfMark } from '@/tools/pdf/options';
import { t } from '@/lib/language';

const FAILED = 'It didn’t work. Check the connection and try again.';

const markOf = (area: FoundArea, by: PdfMark['by']): PdfMark => ({
    ...area,
    kind: 'Redact',
    color: '#000000',
    by,
});

export function PdfRedactDetails({
    doc,
    marks,
    onPage,
}: {
    doc: PdfDocument;
    marks: PdfMarks;
    onPage: (page: number) => void;
}) {
    const [query, setQuery] = useState('');
    const [note, setNote] = useState<string>();
    const [busy, setBusy] = useState(false);
    const [asking, setAsking] = useState(false);
    const place = (found: FoundArea[], by: PdfMark['by'], say: string) => {
        const kept = marks.marks.filter((mark) => by === 'find' || mark.by !== by);
        marks.change({ marks: [...kept, ...found.map((area) => markOf(area, by))] });
        setNote(say);
        const [first] = found;
        if (first) onPage(first.page + 1);
    };
    const run = async (work: () => Promise<void>) => {
        setBusy(true);
        setNote(undefined);
        try {
            await work();
        } catch {
            setNote(FAILED);
        } finally {
            setBusy(false);
        }
    };
    const find = () =>
        run(async () => {
            setNote('Looking through the pages');
            const { findOnPages } = await import('@/tools/pdf/find');
            const found = await findOnPages(doc, query);
            place(
                found.flat(),
                'find',
                found.length
                    ? found.length === 1
                        ? '1 match marked'
                        : `${found.length} matches marked`
                    : 'Not found',
            );
        });
    const faces = () =>
        run(async () => {
            if (!asking && (await missingModels([FACE_NEED])).length) {
                setAsking(true);
                setNote('The face finder is about 15 MB. It is downloaded once and kept.');
                return;
            }
            allowModels([FACE_NEED.id]);
            setAsking(false);
            const [{ facesOnPage }] = await Promise.all([import('@/tools/pdf/faces')]);
            const found: FoundArea[] = [];
            for (let number = 1; number <= doc.numPages; number++) {
                setNote(`Looking at page ${number} of ${doc.numPages}`);
                found.push(...(await facesOnPage(doc, number)));
            }
            place(
                found,
                'face',
                found.length ? `${count(found.length, 'face')} marked` : 'No faces found',
            );
        });
    const clear = (by: PdfMark['by']) => {
        marks.change({ marks: marks.marks.filter((mark) => mark.by !== by) });
        setNote(undefined);
    };
    const has = (by: PdfMark['by']) => marks.marks.some((mark) => mark.by === by);
    return (
        <InspectorSection title="Find what to hide">
            <Input
                icon={Search01Icon}
                width="full"
                aria-label={t('Find text')}
                placeholder={t('A name, number or word')}
                maxLength={250}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' && query.trim() && !busy) void find();
                }}
            />
            <Button size="sm" disabled={!query.trim() || busy} onClick={() => void find()}>
                <HugeiconsIcon icon={Search01Icon} />
                {t('Mark every match')}
            </Button>
            <Button size="sm" disabled={busy} onClick={() => void faces()}>
                <HugeiconsIcon icon={UserIcon} />
                {asking ? t('Download and find faces') : t('Find faces')}
            </Button>
            {has('find') ? (
                <Button size="sm" onClick={() => clear('find')}>
                    {t('Clear search marks')}
                </Button>
            ) : null}
            {has('face') ? (
                <Button size="sm" onClick={() => clear('face')}>
                    {t('Clear face marks')}
                </Button>
            ) : null}
            {busy ? <StripBar /> : null}
            {note ? (
                <Text size="xs" tone="muted">
                    {t(note)}
                </Text>
            ) : null}
        </InspectorSection>
    );
}
