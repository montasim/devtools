import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ModelNote, ModelProgress, useModelAction } from '@/features/ai/model-download';
import { NoMatches } from '@/features/json/components/result/states';

import type { Region } from '../file-redaction';
import { ToolError } from './security-results';

/**
 * Image and PDF redaction: mark every face with one click. The face model downloads only when the user
 * presses the button that names its size; the image never leaves the device.
 */
export function FindFaces({
    find,
    found,
    onFound,
    onClear,
}: {
    /** Finds the faces on every page (an image is page 1). */
    find: (onPage: (page: number, pages: number) => void) => Promise<Record<number, Region[]>>;
    /** Faces marked so far, by page (undefined before a search). */
    found?: Record<number, Region[]>;
    onFound: (faces: Record<number, Region[]>) => void;
    onClear: () => void;
}) {
    const { status, downloading, label } = useModelAction('face', 'Find faces');
    const [finding, setFinding] = useState<{ page: number; pages: number }>();
    const [failed, setFailed] = useState('');

    async function search() {
        setFinding({ page: 1, pages: 1 });
        setFailed('');
        try {
            onFound(await find((page, pages) => setFinding({ page, pages })));
        } catch (e) {
            setFailed(e instanceof Error ? e.message : String(e));
        } finally {
            setFinding(undefined);
        }
    }
    const count = found ? Object.values(found).reduce((n, faces) => n + faces.length, 0) : 0;
    const pages = found ? Object.values(found).filter((faces) => faces.length).length : 0;

    if (status === 'unsupported')
        return (
            <p className="text-sm text-slate-500">Finding faces isn’t available in this browser.</p>
        );
    return (
        <div className="grid gap-2">
            {status === 'unknown' ? (
                <span className="sk h-8 w-28 rounded-lg" />
            ) : (
                <Button
                    size="sm"
                    className="w-fit"
                    disabled={!!finding || downloading}
                    onClick={() => void search()}
                >
                    {finding && finding.pages > 1 && !downloading
                        ? `Looking at page ${finding.page} of ${finding.pages}…`
                        : label}
                </Button>
            )}
            <ModelProgress id="face" name="face" />
            <ModelNote id="face" />
            {failed && <ToolError message={failed} />}
            {found &&
                (count ? (
                    <p className="sec-swap text-sm" key={count}>
                        {count} {count === 1 ? 'face' : 'faces'} marked
                        {Object.keys(found).length > 1 &&
                            ` on ${pages} ${pages === 1 ? 'page' : 'pages'}`}
                        .
                    </p>
                ) : (
                    <NoMatches>No faces found. Draw a rectangle over any face it missed.</NoMatches>
                ))}
            {found && (
                <Button variant="ghost" size="sm" className="w-fit" onClick={onClear}>
                    Clear face marks
                </Button>
            )}
        </div>
    );
}
