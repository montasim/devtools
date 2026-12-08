import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { sizeLabel } from '@/features/image/image';

export function SourceFileName({ file, name = file.name }: { file: File; name?: string }) {
    return (
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="min-w-0 wrap-anywhere">{name}</span>
            <span className="shrink-0 text-xs font-normal text-slate-500">
                {sizeLabel(file.size)}
            </span>
        </span>
    );
}

export function RemoveSourceFile({ name, onRemove }: { name: string; onRemove: () => void }) {
    return (
        <Button variant="ghost" size="sm" aria-label={'Remove ' + name} onClick={onRemove}>
            Remove
        </Button>
    );
}

export function SourceFileList({ count, children }: { count: number; children: ReactNode }) {
    if (count < 2) return children;
    return (
        <details open className="shrink-0 border-b border-slate-100 dark:border-white/10">
            <summary className="cursor-pointer px-4 py-2 text-sm text-slate-700 dark:text-slate-300">
                {count} source files
            </summary>
            {children}
        </details>
    );
}
