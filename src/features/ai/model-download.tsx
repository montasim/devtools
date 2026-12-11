import { Link } from '@tanstack/react-router';
import { Alert02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { transferText, useTransferRate } from '@/hooks/use-transfer';
import { cn } from '@/lib/utils';
import { useEffect } from 'react';

import { checkModel, downloadMb, type ModelId, onDevice, useModel, useModels } from './models';

/**
 * The parts every page with a model uses: the action names the download while the model isn't
 * here ("Remove background (7 MB download)"), and a bar shows while it downloads.
 */
export function useModelAction(id: ModelId, label: string) {
    const { status } = useModel(id);
    const runtime = useModels((s) => s.runtime);
    useEffect(() => {
        void checkModel(id);
    }, [id]);
    return {
        status,
        here: onDevice(status),
        downloading: status === 'downloading',
        unsupported: status === 'unsupported',
        /** What the download moves, for its speed. */
        bytes: downloadMb(id, runtime) * 1e6,
        label:
            onDevice(status) || status === 'unknown' || status === 'downloading'
                ? label
                : `${label} (${downloadMb(id, runtime)} MB download)`,
    };
}

export function ModelProgress({ id, name }: { id: ModelId; name: string }) {
    const { status, progress } = useModel(id);
    const runtime = useModels((s) => s.runtime);
    const downloading = status === 'downloading';
    const bytes = downloadMb(id, runtime) * 1e6;
    const rate = useTransferRate(downloading ? progress : undefined, bytes);
    if (!downloading) return null;
    const pct = Math.round(progress * 100);
    return (
        <div className="grid gap-1 text-xs text-slate-600 dark:text-slate-300">
            <span className="flex flex-wrap justify-between gap-x-3">
                <span>
                    Downloading the {name} model… {pct}%
                </span>
                <span className="tabular-nums">{transferText(progress, bytes, rate)}</span>
            </span>
            <span
                role="progressbar"
                aria-label={`${name} model`}
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"
            >
                <span
                    className="block h-full rounded-full bg-brand-500 transition-[width] duration-300"
                    style={{ width: `${pct}%` }}
                />
            </span>
        </div>
    );
}

/** One line under an action whose model isn't here yet. */
export function ModelNote({ id }: { id: ModelId }) {
    const { status } = useModel(id);
    if (status !== 'absent' && status !== 'error') return null;
    return (
        <p className="text-xs text-slate-500 dark:text-slate-400">
            The model downloads once and runs on this device; your file never leaves it.{' '}
            <Link
                to="/settings"
                className="font-medium text-brand-700 hover:underline dark:text-brand-300"
            >
                Manage AI models
            </Link>
        </p>
    );
}

/** Models whose weights come with use restrictions, and what to tell people before they use them. */
const LICENSES: Partial<Record<ModelId, { url: string; text: string }>> = {
    ocria: {
        url: 'https://huggingface.co/llamaindex/OCRia-nano/blob/main/LICENSE',
        text: 'OCRia-nano (LlamaIndex) is under a restricted license: free for personal use and research. A company with over $2M in yearly revenue or funding, or a product that competes with LlamaParse, needs a license from LlamaIndex.',
    },
};

/** The license warning of a model that has one (nothing otherwise). */
export function LicenseWarning({ id, className }: { id: ModelId; className?: string }) {
    const license = LICENSES[id];
    if (!license) return null;
    return (
        <p
            role="note"
            className={cn(
                'flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200',
                className,
            )}
        >
            <HugeiconsIcon icon={Alert02Icon} size={14} className="mt-px shrink-0" />
            <span>
                {license.text}{' '}
                <a
                    href={license.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium underline underline-offset-2"
                >
                    Read the license
                </a>
            </span>
        </p>
    );
}
