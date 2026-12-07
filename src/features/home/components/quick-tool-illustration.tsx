import { categoryArt, illustrationInk } from '@/features/catalog/category-art';
import { cn } from '@/lib/utils';

const palettes = {
    format: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    'b64-encode': 'bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
    'regex-test': 'bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-300',
    'qr-create': 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
    'pdf-pages': categoryArt['browse-pdf'].color,
    'timestamp-convert': 'bg-cyan-50 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300',
};

type IllustratedTask = keyof typeof palettes;

const sheet = 'rounded-lg border border-current/15 bg-white/95 shadow-sm dark:bg-zinc-900/95';

const qrPattern = [
    '1111100011111',
    '1000101010001',
    '1010100010101',
    '1000111010001',
    '1111101011111',
    '0000001000000',
    '1101010110110',
    '0000011000101',
    '1111100111010',
    '1000101011001',
    '1010110010100',
    '1000100110111',
    '1111101011101',
];

function Preview({ task }: { task: IllustratedTask }) {
    switch (task) {
        case 'format':
            return (
                <div className={cn(sheet, 'w-28 -rotate-6 px-2.5 py-1.5 leading-tight')}>
                    <div>{'{'}</div>
                    <div className="ml-2.5 whitespace-nowrap">
                        <span className="text-slate-700 dark:text-slate-300">"ready"</span>: true
                    </div>
                    <div>{'}'}</div>
                </div>
            );
        case 'b64-encode':
            return (
                <div className="flex flex-col items-center leading-tight">
                    <div className={cn(sheet, '-translate-x-5 px-2.5 py-1')}>hello</div>
                    <div className="leading-3">↓</div>
                    <div className={cn(sheet, 'translate-x-4 px-2.5 py-1')}>aGVsbG8=</div>
                </div>
            );
        case 'regex-test':
            return (
                <div className={cn(sheet, 'w-28 rotate-5 px-2.5 py-2')}>
                    <div className="border-b border-current/15 pb-1.5">{'/[A-Z]+/g'}</div>
                    <div className="mt-1.5 whitespace-nowrap text-slate-700 dark:text-slate-300">
                        ref{' '}
                        <span className="rounded-sm bg-brand-100 px-1 text-brand-800 dark:bg-brand-900 dark:text-brand-100">
                            API
                        </span>{' '}
                        24
                    </div>
                </div>
            );
        case 'qr-create':
            return (
                <div className={cn(sheet, '-rotate-6 p-2')}>
                    <div className="grid grid-cols-[repeat(13,3px)]">
                        {qrPattern.map((row, y) =>
                            [...row].map((cell, x) => (
                                <span
                                    key={`${y}-${x}`}
                                    className={cn('size-[3px]', cell === '1' && 'bg-current')}
                                />
                            )),
                        )}
                    </div>
                </div>
            );
        case 'pdf-pages':
            return (
                <div className="relative h-14 w-24">
                    <div
                        className={cn(
                            sheet,
                            'absolute top-1 left-2 h-11 w-11 -rotate-15 opacity-70',
                        )}
                    />
                    <div
                        className={cn(
                            sheet,
                            'absolute top-1 right-2 h-11 w-11 rotate-15 opacity-70',
                        )}
                    />
                    <div
                        className={cn(
                            sheet,
                            'absolute inset-y-0 left-1/2 flex w-12 -translate-x-1/2 flex-col items-start gap-1.5 p-2',
                        )}
                    >
                        <span className="rounded-sm bg-slate-100 px-1 text-[9px] font-semibold dark:bg-slate-800">
                            PDF
                        </span>
                        <span className="h-0.5 w-full rounded-full bg-current/25" />
                        <span className="h-0.5 w-3/4 rounded-full bg-current/25" />
                    </div>
                </div>
            );
        case 'timestamp-convert':
            return (
                <div className="relative flex h-14 w-28 items-end">
                    <div className={cn(sheet, 'mb-1 w-28 px-2 py-1.5 text-center tracking-tight')}>
                        1704067200
                    </div>
                    <div
                        className={cn(
                            sheet,
                            'absolute -top-0.5 right-3 size-8 rotate-12 rounded-full',
                        )}
                    >
                        <span className="absolute top-[6px] left-[13px] h-2 w-0.5 rounded-full bg-current" />
                        <span className="absolute top-[13px] left-[13px] h-0.5 w-1.5 rounded-full bg-current" />
                    </div>
                </div>
            );
    }
}

/** Decorative previews use fixed examples. Tool links provide their accessible names. */
export function QuickToolIllustration({ task }: { task: IllustratedTask }) {
    return (
        <div
            aria-hidden="true"
            data-tool-preview={task}
            className={cn(
                'relative isolate grid h-24 w-full place-items-center overflow-hidden rounded-lg font-mono text-[11px] font-medium',
                palettes[task],
            )}
        >
            <div className="absolute inset-0 -z-10 bg-[radial-gradient(currentColor_0.7px,transparent_0.7px)] bg-[size:12px_12px] opacity-15 [mask-image:radial-gradient(ellipse_at_center,black,transparent_85%)]" />
            <div
                className={cn(
                    'translate-y-1 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-y-0.5',
                    illustrationInk,
                )}
            >
                <Preview task={task} />
            </div>
        </div>
    );
}
