import {
    Bug01Icon,
    CleanIcon,
    Copy01Icon,
    Home01Icon,
    RefreshIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
    PageState,
    PageStateActions,
    PageStateDetails,
    PageStateOption,
    PageStateOptions,
    PageStateText,
} from '@/components/ui/page-state';
import { reportIssue } from '@/lib/report-issue';
import { useToolValuesStore } from '@/stores/tool-values';
import { t } from '@/lib/language';

function without<T>(all: Record<string, T>, id: string) {
    return Object.fromEntries(Object.entries(all).filter(([key]) => key !== id));
}

function startToolFresh(toolId: string) {
    useToolValuesStore.setState((state) => ({
        tools: without(state.tools, toolId),
        results: without(state.results, toolId),
    }));
    window.location.reload();
}

function startWithoutSavedData() {
    for (const key of Object.keys(localStorage).filter((name) => name.startsWith('devtools.'))) {
        localStorage.setItem(`devtools-backup:${key}`, localStorage.getItem(key) ?? '');
        localStorage.removeItem(key);
    }
    window.location.assign('/');
}

export function CrashView({
    name,
    toolId,
    lines,
    whole,
}: {
    name: string;
    toolId?: string;
    lines: string[];
    whole?: boolean;
}) {
    const [copied, setCopied] = useState(false);
    const title = whole ? 'DevTools couldn’t start' : `${name} stopped working`;
    const copy = () =>
        void navigator.clipboard.writeText(lines.join('\n')).then(
            () => setCopied(true),
            () => setCopied(false),
        );
    return (
        <PageState scene={whole ? 'unplugged' : 'stopped'} code="500" title={title} role="alert">
            <PageStateText>
                {t(
                    'Something broke on our side, not yours. Your saved work is still in this browser, and reloading usually fixes it.',
                )}
            </PageStateText>
            <PageStateActions>
                <Button variant="primary" onClick={() => window.location.reload()}>
                    <HugeiconsIcon icon={RefreshIcon} />
                    {t('Reload')}
                </Button>
                {whole ? null : (
                    <Button onClick={() => window.location.assign('/')}>
                        <HugeiconsIcon icon={Home01Icon} />
                        {t('Home')}
                    </Button>
                )}
            </PageStateActions>
            <PageStateOptions title="If it happens again">
                {toolId && !whole ? (
                    <PageStateOption
                        icon={CleanIcon}
                        title="Start this tool fresh"
                        detail="Clears what you typed in it and its settings. Your Library stays."
                        onClick={() => startToolFresh(toolId)}
                    />
                ) : null}
                {whole ? (
                    <PageStateOption
                        icon={CleanIcon}
                        title="Start without saved data"
                        detail="Sets saved data aside in this browser, in case it causes the problem."
                        onClick={startWithoutSavedData}
                    />
                ) : null}
                <PageStateOption
                    icon={Bug01Icon}
                    title="Report it on GitHub"
                    detail="Opens a report with the error details filled in. You can read it before sending."
                    onClick={() => reportIssue(title, lines)}
                />
            </PageStateOptions>
            <PageStateDetails lines={lines}>
                <Button size="sm" onClick={copy}>
                    <HugeiconsIcon icon={Copy01Icon} />
                    {copied ? t('Copied') : t('Copy details')}
                </Button>
            </PageStateDetails>
        </PageState>
    );
}
