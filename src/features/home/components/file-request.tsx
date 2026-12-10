import { ArrowRight01Icon, SparklesIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AiBadge } from '@/features/ai/ai-badge';
import { type Option, planRequest, type Step } from '@/features/ai/file-commands/plan';
import { checkRuntime, useModels } from '@/features/ai/models';
import {
    checkSearchModel,
    downloadSearchModel,
    searchDownloadMb,
    useSearchModel,
} from '@/features/ai/semantic-search';
import { taskLink, TASKS } from '@/features/json/tasks/registry';
import { stageFileImport } from '@/features/library/file-handoff';

const labelOf = (option: Option) => TASKS[option.action.task].label;

/** "Rotation (°): -90 · Flip: On", in the page's own labels. */
function settingsText({ action, settings }: Option) {
    const shown = Object.entries(settings).map(([key, value]) => {
        const label = action.parameters.properties[key].description.replace(
            / \((hex|e\.g\.[^)]*)\)/,
            '',
        );
        return `${label}: ${value}`;
    });
    return shown.length ? shown.join(' · ') : 'Default settings';
}

/**
 * Describe what to do with an image or PDF: the on-device search model picks the closest actions,
 * code reads their settings from the text, and nothing opens until the person picks one.
 */
export function FileRequest({ file }: { file: File }) {
    const navigate = useNavigate();
    const model = useSearchModel();
    const downloadMb = searchDownloadMb(useModels((m) => m.runtime));
    const [text, setText] = useState('');
    // The answer belongs to the words it was found for: editing them hides it
    const [found, setFound] = useState<{ query: string; steps: Step[] }>();
    const [finding, setFinding] = useState(false);
    const [chosen, setChosen] = useState<Option>();
    useEffect(() => {
        void checkSearchModel({ warm: true });
        void checkRuntime();
    }, []);

    if (model.status === 'unsupported') return null;
    const ready = model.status === 'ready';
    const busy = model.status === 'downloading' || model.status === 'preparing';
    const query = text.trim();
    const steps = found?.query === query ? found.steps : undefined;
    const first = steps?.[0];

    async function find() {
        if (!ready || !query || finding) return;
        setFinding(true);
        try {
            const planned = await planRequest(query, file);
            setFound({ query, steps: planned });
            setChosen(planned[0]?.fits ? planned[0].options[0] : undefined);
        } finally {
            setFinding(false);
        }
    }

    async function open(option: Option) {
        stageFileImport(option.action.task, file, option.settings);
        await navigate(taskLink(option.action.task));
    }

    return (
        <div className="grid gap-2">
            <label
                htmlFor="file-request"
                className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-100"
            >
                Or describe what to do <AiBadge />
            </label>
            <div className="flex gap-2">
                <Input
                    id="file-request"
                    value={text}
                    placeholder="e.g. rotate 90 degrees, or pages 3 to 5"
                    maxLength={300}
                    onChange={(event) => setText(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key !== 'Enter') return;
                        event.preventDefault(); // not the form's own Open
                        void find();
                    }}
                    className="h-8"
                />
                {ready ? (
                    <Button size="sm" onClick={() => void find()} disabled={!query || finding}>
                        Find
                    </Button>
                ) : (
                    <Button size="sm" onClick={downloadSearchModel} disabled={busy}>
                        <HugeiconsIcon icon={SparklesIcon} />
                        {busy ? 'Getting ready…' : `Turn on (${downloadMb} MB)`}
                    </Button>
                )}
            </div>
            {!ready && (
                <p className="text-xs text-slate-600 dark:text-slate-400" role="status">
                    {model.status === 'downloading'
                        ? `Downloading the search model… ${Math.round(model.progress * 100)}%`
                        : model.status === 'preparing'
                          ? 'Reading the tool list…'
                          : model.status === 'error'
                            ? 'The download stopped. Try again.'
                            : 'A small search model runs on this device to find the action. Your file and words stay here.'}
                </p>
            )}
            {first && (
                <div
                    className="grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5"
                    data-enter
                >
                    {chosen ? (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 dark:text-white">
                                    {labelOf(chosen)}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                                    {settingsText(chosen)}
                                </p>
                            </div>
                            <Button
                                size="sm"
                                variant="primary"
                                className="btn-accent"
                                onClick={() => void open(chosen)}
                            >
                                Open with these settings
                                <HugeiconsIcon icon={ArrowRight01Icon} />
                            </Button>
                        </div>
                    ) : (
                        <p className="text-sm text-slate-700 dark:text-slate-200">
                            {first.fits
                                ? 'Pick one of these, or describe it differently.'
                                : 'No action seems to do that. The closest ones:'}
                        </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                        {chosen && (
                            <span className="text-xs text-slate-600 dark:text-slate-400">Or:</span>
                        )}
                        {first.options
                            .filter((option) => option !== chosen)
                            .map((option) => (
                                <Button
                                    key={option.action.name}
                                    size="sm"
                                    onClick={() => setChosen(option)}
                                >
                                    {labelOf(option)}
                                </Button>
                            ))}
                        {chosen && (
                            <Button size="sm" variant="ghost" onClick={() => setChosen(undefined)}>
                                None of these
                            </Button>
                        )}
                    </div>
                    {steps.length > 1 && (
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                            This opens the first step. Then, from its result:{' '}
                            {steps
                                .slice(1)
                                .map((step) => (step.fits ? labelOf(step.options[0]) : step.text))
                                .join(', then ')}
                            .
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}
