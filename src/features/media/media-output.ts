/** What slow media work is doing now; done is 0–1 when the share is known. */
export type MediaStep = { label: string; done?: number };
export type OnMediaStep = (step: MediaStep) => void;

export interface MediaOutput {
    summary: string;
    files: File[];
    preview?: File;
    rows?: { label: string; value: string }[];
    /** Text to show and copy (a transcript). */
    text?: string;
}

export interface MediaDimensions {
    width: number;
    height: number;
}

export function mediaStamp(seconds: number) {
    return seconds.toFixed(2) + ' s';
}

export function reportFiles(name: string, rows: NonNullable<MediaOutput['rows']>) {
    return [
        new File(
            [
                JSON.stringify(
                    Object.fromEntries(rows.map(({ label, value }) => [label, value])),
                    null,
                    2,
                ),
            ],
            name + '.json',
            { type: 'application/json' },
        ),
        new File([rows.map(({ label, value }) => label + ': ' + value).join('\n')], name + '.txt', {
            type: 'text/plain',
        }),
    ];
}
