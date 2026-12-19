import { useState } from 'react';

import { Pane, PaneRow, PaneStack, PhoneTabs, Placeholder } from '@/components/ui/code';
import { DiffView } from '@/components/ui/diff-view';
import { TextSource } from '@/components/ui/text-source';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ResultEmpty } from '@/components/ui/result-empty';
import { useCompareView } from '@/hooks/use-compare-view';
import { compareLines } from '@/lib/text-compare';

export function TextCompareLive({
    phone,
    a,
    b,
    onA,
    onB,
    what,
    ignore,
    wrap,
}: {
    phone: boolean;
    a: string;
    b: string;
    onA: (text: string) => void;
    onB: (text: string) => void;
    what: string;
    ignore: { space: boolean; fold: boolean };
    wrap: boolean;
}) {
    const [tab, setTab] = useState('a');
    const view = useCompareView();
    const original = (bare: boolean) => (
        <TextSource
            bare={bare}
            title="Original"
            pad="md"
            what={`the original ${what}`}
            value={a}
            onChange={onA}
        />
    );
    const changed = (bare: boolean) => (
        <TextSource
            bare={bare}
            title="Changed"
            pad="md"
            what={`the changed ${what}`}
            value={b}
            onChange={onB}
        />
    );
    const diff = compareLines(a.split('\n'), b.split('\n'), ignore);
    const ready = Boolean(a.trim() && b.trim()) && diff.added + diff.removed > 0;
    const changes =
        !a.trim() || !b.trim() ? (
            <ResultEmpty
                title="The changes will appear here"
                hint={
                    a.trim() || b.trim()
                        ? `Paste the ${a.trim() ? 'changed' : 'original'} ${what} to compare`
                        : `Paste the original and the changed ${what}`
                }
            />
        ) : diff.added + diff.removed === 0 ? (
            <Placeholder tone="muted">No differences</Placeholder>
        ) : (
            <DiffView
                layout={view.layout}
                onLayout={view.setLayout}
                rows={diff.rows}
                unified={diff.unified}
                wrap={wrap}
                collapsed={view.collapsed}
                onCollapse={phone ? undefined : view.setCollapsed}
            />
        );
    if (phone)
        return (
            <Pane>
                <PhoneTabs>
                    <ToggleGroup
                        type="single"
                        width="full"
                        value={tab}
                        onValueChange={(next) => next && setTab(next)}
                        aria-label="Show"
                    >
                        <ToggleGroupItem value="a">Original</ToggleGroupItem>
                        <ToggleGroupItem value="b">Changed</ToggleGroupItem>
                        <ToggleGroupItem value="diff">Changes</ToggleGroupItem>
                    </ToggleGroup>
                </PhoneTabs>
                {tab === 'a' ? original(true) : tab === 'b' ? changed(true) : changes}
            </Pane>
        );
    return (
        <PaneStack>
            {ready && view.collapsed ? null : (
                <PaneRow>
                    {original(false)}
                    {changed(false)}
                </PaneRow>
            )}
            {changes}
        </PaneStack>
    );
}
