import { Link } from '@tanstack/react-router';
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
        label:
            onDevice(status) || status === 'unknown' || status === 'downloading'
                ? label
                : `${label} (${downloadMb(id, runtime)} MB download)`,
    };
}

export function ModelProgress({ id, name }: { id: ModelId; name: string }) {
    const { status, progress } = useModel(id);
    if (status !== 'downloading') return null;
    const pct = Math.round(progress * 100);
    return (
        <div className="grid gap-1 text-xs text-slate-600 dark:text-slate-300">
            Downloading the {name} model… {pct}%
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
