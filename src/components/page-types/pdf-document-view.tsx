import { liveStamp, type PdfStamp } from '@/components/page-types/pdf-read-tools';
import { settingOf } from '@/components/page-types/pdf-run';
import {
    DocumentLine,
    DocumentPage,
    DocumentTitle,
    MarkedArea,
    MissingMark,
    PageStrip,
    PageThumb,
    PageWatermark,
    RedactedLine,
    TextLines,
} from '@/components/ui/pages';
import { Canvas, WorkspaceBody } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

const HEADINGS = ['Service agreement', '2. Services', '3. Payment', '4. Term and notice'];

export function PdfDocumentView({
    size,
    page,
    total,
    onPage,
    stamp: base = {},
    strip = true,
    hits = [],
}: {
    size: WorkspaceSize;
    page: number;
    total: number;
    onPage: (page: number) => void;
    stamp?: PdfStamp;
    strip?: boolean;
    hits?: number[];
}) {
    const thumb = size === 'tablet' ? 'sm' : 'md';
    const identity = useToolIdentity();
    const values = useToolValues();
    const stamp = liveStamp(identity?.id, base, (key) => settingOf(values, key), page, total);
    return (
        <WorkspaceBody>
            {size === 'phone' || !strip ? null : (
                <PageStrip size={thumb}>
                    {Array.from({ length: total }, (_, index) => index + 1).map((number) => (
                        <PageThumb
                            key={number}
                            number={number}
                            size={thumb}
                            selected={number === page}
                            marked={(stamp.redacted && number === 3) || (hits[number - 1] ?? 0) > 0}
                            onSelect={() => onPage(number)}
                        />
                    ))}
                </PageStrip>
            )}
            <Canvas align="document">
                <DocumentPage size={size}>
                    {stamp.top ? (
                        <DocumentLine label={stamp.top[0]} value={stamp.top[1]} ink={stamp.ink} />
                    ) : null}
                    <DocumentTitle>{HEADINGS[(page - 1) % HEADINGS.length]}</DocumentTitle>
                    <TextLines count={4} />
                    {stamp.redacted && page === 3 ? <RedactedLine /> : null}
                    {stamp.watermark ? <PageWatermark {...stamp.watermark} /> : null}
                    <TextLines count={5} />
                    {stamp.fields?.map(([label, value]) => (
                        <DocumentLine key={label} label={label} value={value} />
                    ))}
                    {stamp.area ? <MarkedArea /> : null}
                    {Array.from({ length: Math.min(hits[page - 1] ?? 0, 4) }, (_, index) => (
                        <MarkedArea key={index} />
                    ))}
                    {stamp.mark ? (
                        <MissingMark color={stamp.markColor}>{stamp.mark}</MissingMark>
                    ) : null}
                    <TextLines count={5} />
                    {stamp.bottom ? (
                        <DocumentLine
                            label={stamp.bottom[0]}
                            value={stamp.bottom[1]}
                            ink={stamp.ink}
                        />
                    ) : null}
                </DocumentPage>
            </Canvas>
        </WorkspaceBody>
    );
}
