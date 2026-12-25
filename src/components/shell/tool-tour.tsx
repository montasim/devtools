import { useState, useSyncExternalStore, type RefObject } from 'react';

import { Button } from '@/components/ui/button';
import { uiZoom } from '@/lib/appearance';
import { OverlayLayout, OverlayText, TourCard } from '@/components/ui/overlays';
import { t } from '@/lib/language';

export type TourStep = { slot?: string; button?: string; title: string; text: string };

const subscribe = (change: () => void) => {
    window.addEventListener('resize', change);
    window.addEventListener('scroll', change, true);
    return () => {
        window.removeEventListener('resize', change);
        window.removeEventListener('scroll', change, true);
    };
};

const targetOf = (root: Element | null, step: TourStep) =>
    step.slot
        ? root?.querySelector(`[data-slot=${step.slot}]`)
        : [...(root?.querySelectorAll('[data-slot=task-bar] button') ?? [])].find(
              (button) =>
                  button.getAttribute('aria-label') === step.button ||
                  (button.textContent ?? '').trim().startsWith(step.button ?? '\u0000'),
          );

const spotOf = (root: Element | null, step: TourStep) => {
    const box = targetOf(root, step)?.getBoundingClientRect();
    return box && box.width > 0 && box.height > 0
        ? [box.top, box.left, box.width, box.height]
              .map((value) => Math.round(value / uiZoom()))
              .join(',')
        : '';
};

export function ToolTour({
    root,
    steps,
    phone,
    onClose,
}: {
    root: RefObject<Element | null>;
    steps: TourStep[];
    phone: boolean;
    onClose: () => void;
}) {
    const [index, setIndex] = useState(0);
    const spots = useSyncExternalStore(
        subscribe,
        () => steps.map((step) => spotOf(root.current, step)).join('|'),
        () => '',
    ).split('|');
    const shown = steps
        .map((step, at) => ({ step, spot: spots[at] ?? '' }))
        .filter((item) => item.spot);
    if (!shown.length) return null;
    const at = Math.min(index, shown.length - 1);
    const current = shown[at];
    if (!current) return null;
    const [top = 0, left = 0, width = 0, height = 0] = current.spot.split(',').map(Number);
    const last = at === shown.length - 1;
    return (
        <TourCard
            placement={phone ? 'phone' : 'anchored'}
            step={`Step ${at + 1} of ${shown.length}`}
            title={current.step.title}
            spot={{ top, left, width, height }}
            onClose={onClose}
        >
            <OverlayText kind="muted">{current.step.text}</OverlayText>
            <OverlayLayout>
                {last ? null : (
                    <Button variant="ghost" onClick={onClose}>
                        {t('Skip the tour')}
                    </Button>
                )}
                <OverlayText kind="spacer" />
                {at > 0 ? <Button onClick={() => setIndex(at - 1)}>{t('Back')}</Button> : null}
                <Button variant="primary" onClick={() => (last ? onClose() : setIndex(at + 1))}>
                    {last ? t('Done') : t('Next')}
                </Button>
            </OverlayLayout>
        </TourCard>
    );
}

console.assert(
    spotOf(null, { slot: 'task-bar', title: '', text: '' }) === '',
    'a missing target has no spot',
);
