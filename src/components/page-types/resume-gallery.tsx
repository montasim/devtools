import { useState, type ReactNode } from 'react';

import { Pane, PaneToolbar, StyleGrid } from '@/components/ui/code';
import { ResumeTile } from '@/components/ui/resume-sheet';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
    TEMPLATE_FILTERS,
    TEMPLATE_NAMES,
    TEMPLATES,
    templateOf,
    thumbOf,
    type TemplateName,
} from '@/lib/resume/templates';
import { t } from '@/lib/language';

export function ResumeGallery({
    selected,
    onPick,
    actions,
}: {
    selected?: TemplateName;
    onPick: (template: TemplateName) => void;
    actions?: ReactNode;
}) {
    const [filter, setFilter] = useState('All');
    const fits = TEMPLATE_FILTERS.find(({ label }) => label === filter)?.fits ?? (() => true);
    return (
        <Pane>
            <PaneToolbar size="compact">
                <ToggleGroup
                    type="single"
                    value={filter}
                    onValueChange={(next) => next && setFilter(next)}
                    aria-label={t('Templates')}
                >
                    {TEMPLATE_FILTERS.map((one) => (
                        <ToggleGroupItem key={one.label} value={one.label}>
                            {t(one.label)}{' '}
                            {TEMPLATE_NAMES.filter((name) => one.fits(templateOf(name))).length}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
                {actions}
            </PaneToolbar>
            <StyleGrid>
                {TEMPLATE_NAMES.filter((name) => fits(templateOf(name))).map((name, order) => (
                    <ResumeTile
                        key={name}
                        name={name}
                        detail={TEMPLATES[name].detail}
                        image={thumbOf(name)}
                        order={order}
                        selected={name === selected}
                        onClick={() => onPick(name)}
                    />
                ))}
            </StyleGrid>
        </Pane>
    );
}
