import { RefreshIcon, SmartphoneIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { LivePreview, SandboxFrame } from '@/components/ui/ide';
import { ResultEmpty } from '@/components/ui/result-empty';
import { BarSpacer } from '@/components/ui/workspace';
import type { Sandbox } from '@/hooks/use-sandbox';
import { t } from '@/lib/language';

export function PlaygroundPreview({
    sandbox,
    width,
    hidden,
    onRun,
}: {
    sandbox: Sandbox;
    width: 'desktop' | 'tablet' | 'phone';
    hidden?: boolean;
    onRun: () => void;
}) {
    const [narrow, setNarrow] = useState(false);
    const { run, attach } = sandbox;
    const live = run && run.status !== 'stopped';
    return (
        <LivePreview
            width={width}
            hidden={hidden}
            narrow={narrow || !live}
            toolbar={
                <>
                    {t('Preview')}
                    <BarSpacer />
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('Reload preview')}
                        onClick={onRun}
                    >
                        <HugeiconsIcon icon={RefreshIcon} />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('Phone size')}
                        aria-pressed={narrow}
                        onClick={() => setNarrow(!narrow)}
                    >
                        <HugeiconsIcon icon={SmartphoneIcon} />
                    </Button>
                </>
            }
        >
            {live ? (
                <SandboxFrame
                    key={run.id}
                    ref={attach}
                    page={run.page}
                    fit={narrow ? 'narrow' : 'full'}
                />
            ) : (
                <ResultEmpty
                    title={run ? 'The page was stopped' : 'Your page will appear here'}
                    hint={
                        run
                            ? 'Change the code, then press Run to try again.'
                            : 'Type some code to see it run.'
                    }
                />
            )}
        </LivePreview>
    );
}
