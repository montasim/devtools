import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, type ReactNode } from 'react';

import { ArrowLeft01Icon, ArrowRight01Icon } from '@/lib/arrow-icons';
import { t } from '@/lib/language';

const TAKES_ARROWS =
    'input,textarea,select,[contenteditable],[role=slider],[role=dialog],[role=alertdialog],[role=menu],[role=listbox],[role=tablist],[role=radiogroup]';

function StageStep({
    label,
    side,
    onStep,
}: {
    label: string;
    side: 'before' | 'after';
    onStep?: () => void;
}) {
    return (
        <button
            type="button"
            aria-label={t(label)}
            disabled={!onStep}
            onClick={onStep}
            className={`absolute top-1/2 z-10 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-border bg-card text-foreground shadow-md outline-none hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-default disabled:opacity-40 motion-safe:transition-colors [&>svg]:size-5 ${side === 'before' ? 'start-3' : 'end-3'}`}
        >
            <HugeiconsIcon icon={side === 'before' ? ArrowLeft01Icon : ArrowRight01Icon} />
        </button>
    );
}

function StageSteps({
    previous,
    next,
    onPrevious,
    onNext,
    children,
}: {
    previous: string;
    next: string;
    onPrevious?: () => void;
    onNext?: () => void;
    children: ReactNode;
}) {
    const steps = useRef({ onPrevious, onNext });
    useEffect(() => {
        steps.current = { onPrevious, onNext };
    });
    useEffect(() => {
        const move = (event: KeyboardEvent) => {
            const { key, target } = event;
            if (key !== 'ArrowLeft' && key !== 'ArrowRight') return;
            if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
            if (event.shiftKey || (target instanceof Element && target.closest(TAKES_ARROWS)))
                return;
            const back = (key === 'ArrowLeft') === (document.documentElement.dir !== 'rtl');
            const step = back ? steps.current.onPrevious : steps.current.onNext;
            if (!step) return;
            event.preventDefault();
            step();
        };
        window.addEventListener('keydown', move);
        return () => window.removeEventListener('keydown', move);
    }, []);
    return (
        <div data-slot="stage-steps" className="relative flex min-h-0 min-w-0 flex-1">
            {children}
            <StageStep side="before" label={previous} onStep={onPrevious} />
            <StageStep side="after" label={next} onStep={onNext} />
        </div>
    );
}

export { StageSteps };
