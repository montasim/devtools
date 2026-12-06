import { LinkSquare01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useCopy } from '@/hooks/use-copy';

import { aiLaunch, type AI_PROVIDERS } from '../ai-prompt';

type Provider = (typeof AI_PROVIDERS)[number];
type Handoff = { provider: Provider; prompt: string; url: string };

export function useAiPromptHandoff() {
    const [handoff, setHandoff] = useState<Handoff>();
    const { copy, copied } = useCopy();

    function open(provider: Provider, prompt: string) {
        const { url, paste } = aiLaunch(provider.id, prompt);
        if (paste) {
            setHandoff({ provider, prompt, url });
            void copy(prompt, 'Prompt copied');
            return;
        }
        window.open(url, '_blank', 'noopener,noreferrer');
    }

    return {
        open,
        dialog: handoff && (
            <Dialog open onOpenChange={(open) => !open && setHandoff(undefined)}>
                <DialogContent>
                    <DialogHeader icon={<HugeiconsIcon icon={handoff.provider.icon} />}>
                        <DialogTitle>Work with {handoff.provider.label}</DialogTitle>
                        <DialogDescription>
                            Open {handoff.provider.label}, then paste the prompt into the chat.
                        </DialogDescription>
                    </DialogHeader>
                    <textarea
                        aria-label="Prompt"
                        value={handoff.prompt}
                        readOnly
                        onFocus={(event) => event.currentTarget.select()}
                        rows={6}
                        className="mt-4 w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                    />
                    <DialogFooter>
                        <Button onClick={() => void copy(handoff.prompt, 'Prompt copied')}>
                            {copied ? 'Copied' : 'Copy prompt'}
                        </Button>
                        <Button asChild>
                            <a href={handoff.url} target="_blank" rel="noreferrer">
                                Open {handoff.provider.label}
                                <HugeiconsIcon icon={LinkSquare01Icon} />
                            </a>
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        ),
    };
}
