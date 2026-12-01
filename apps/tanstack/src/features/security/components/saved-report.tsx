import { RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { CopyChip } from '@/features/json/components/result/cards-view';

import { Bar, Card } from './security-ui';

/** A report opened from My library on a page that builds its result live: read-only, until Start over. */
export default function SavedReport({ text, onClear }: { text: string; onClear: () => void }) {
    return (
        <Card label="Saved result">
            <Bar
                actions={
                    <>
                        <CopyChip text={text} what="saved result" labelClassName="max-sm:hidden" />
                        <Button variant="primary" size="sm" className="px-3" onClick={onClear}>
                            <HugeiconsIcon
                                icon={RefreshIcon}
                                size={14}
                                className="nudge nudge-spin"
                            />
                            Start over
                        </Button>
                    </>
                }
            >
                <p className="text-sm text-slate-600 dark:text-slate-300">
                    <span className="font-medium text-slate-900 dark:text-white">Saved result</span>{' '}
                    · opened from My library
                </p>
            </Bar>
            <pre className="ws-scroll sec-swap min-h-0 flex-1 overflow-auto p-4 font-mono text-sm leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-100">
                {text}
            </pre>
        </Card>
    );
}
