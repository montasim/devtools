import { useState } from 'react';

import {
    CodeBlock,
    CodeSurface,
    Pane,
    PaneRow,
    PaneStack,
    PhoneTabs,
    Placeholder,
} from '@/components/ui/code';
import { TextSource } from '@/components/ui/text-source';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ResultEmpty } from '@/components/ui/result-empty';
import { compareLines } from '@/lib/text-compare';

export function TextCompareLive({
    phone,
    a,
    b,
    onA,
    onB,
    what,
    ignore,
    sideBySide,
    wrap,
}: {
    phone: boolean;
    a: string;
    b: string;
    onA: (text: string) => void;
    onB: (text: string) => void;
    what: string;
    ignore: { space: boolean; fold: boolean };
    sideBySide: boolean;
    wrap: boolean;
}) {
    const [tab, setTab] = useState('a');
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
    const block = (lines: string[], tones: ('added' | 'removed' | undefined)[]) => (
        <CodeSurface>
            <CodeBlock lines={lines} tones={tones} wrap={wrap} />
        </CodeSurface>
    );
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
        ) : sideBySide && !phone ? (
            <PaneRow>
                <Pane title="Original" titleSize="xs">
                    {block(diff.left.lines, diff.left.tones)}
                </Pane>
                <Pane title="Changed" titleSize="xs">
                    {block(diff.right.lines, diff.right.tones)}
                </Pane>
            </PaneRow>
        ) : (
            <Pane title="Changes" titleSize="xs">
                {block(diff.unified.lines, diff.unified.tones)}
            </Pane>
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
            <PaneRow>
                {original(false)}
                {changed(false)}
            </PaneRow>
            {changes}
        </PaneStack>
    );
}
