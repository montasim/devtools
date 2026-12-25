import { Delete02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { CopyButton, Placeholder } from '@/components/ui/code';
import { ConsoleLine, OutputPanel, OutputTab, SandboxFrame } from '@/components/ui/ide';
import type { Sandbox } from '@/hooks/use-sandbox';
import type { FoundLine } from '@/lib/playground/files';
import { t } from '@/lib/language';

export function PlaygroundOutput({
    sandbox,
    unseen,
    fill,
    hidden,
    onJump,
}: {
    sandbox: Sandbox;
    unseen: boolean;
    fill?: boolean;
    hidden?: boolean;
    onJump: (file: FoundLine['name'], line: number) => void;
}) {
    const [only, setOnly] = useState(false);
    const { run, attach, clear } = sandbox;
    const lines = run?.lines ?? [];
    const problems = lines.filter(({ level }) => level === 'error' || level === 'warn');
    const shown = only ? problems : lines;
    return (
        <OutputPanel
            fill={fill}
            hidden={hidden}
            tabs={
                <>
                    <OutputTab active={!only} onClick={() => setOnly(false)}>
                        {t('Console ·')} {lines.length}
                    </OutputTab>
                    <OutputTab active={only} onClick={() => setOnly(true)}>
                        {t('Problems ·')} {problems.length}
                    </OutputTab>
                </>
            }
            actions={
                lines.length ? (
                    <>
                        <CopyButton
                            iconOnly
                            label="Copy the console"
                            text={shown.map(({ text }) => text).join('\n')}
                        />
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t('Clear console')}
                            onClick={clear}
                        >
                            <HugeiconsIcon icon={Delete02Icon} />
                        </Button>
                    </>
                ) : null
            }
        >
            {shown.length ? (
                shown.map(({ level, text, file, line }, at) => (
                    <ConsoleLine
                        key={at}
                        level={level}
                        source={file && line ? `${file}:${line}` : undefined}
                        onSource={() => file && line && onJump(file, line)}
                    >
                        {text}
                    </ConsoleLine>
                ))
            ) : (
                <Placeholder tone="inline">
                    {only
                        ? t('No warnings or errors')
                        : run?.status === 'running'
                          ? t('Waiting for output')
                          : run
                            ? t('The code ran and logged nothing')
                            : t('console.log output will appear here')}
                </Placeholder>
            )}
            {unseen && run && run.status !== 'stopped' ? (
                <SandboxFrame key={run.id} ref={attach} page={run.page} fit="unseen" />
            ) : null}
        </OutputPanel>
    );
}
