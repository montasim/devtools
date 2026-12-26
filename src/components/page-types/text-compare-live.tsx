import { ArrowDataTransferHorizontalIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Pane, PaneRow, PaneStack, PhoneTabs } from '@/components/ui/code';
import { DiffView } from '@/components/ui/diff-view';
import { TextSource } from '@/components/ui/text-source';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ResultEmpty } from '@/components/ui/result-empty';
import { useCompareView } from '@/hooks/use-compare-view';
import { jsonDiffView } from '@/lib/json-diff';
import { compareLines } from '@/lib/text-compare';
import { canonicalJson } from '@/lib/text-diff';
import { t } from '@/lib/language';

export function TextCompareLive({
    phone,
    a,
    b,
    onA,
    onB,
    what,
    limit,
    ignore,
    wrap,
    json = false,
    tree = false,
    result,
}: {
    phone: boolean;
    a: string;
    b: string;
    onA: (text: string) => void;
    onB: (text: string) => void;
    what: string;
    limit?: string;
    ignore: { space: boolean; fold: boolean; order: boolean };
    wrap: boolean;
    json?: boolean;
    tree?: boolean;
    result?: ReactNode;
}) {
    const [tab, setTab] = useState('a');
    const view = useCompareView();
    const original = (bare: boolean) => (
        <TextSource
            bare={bare}
            title="Original"
            pad="md"
            what={t('the original {{a}}', { a: what })}
            value={a}
            onChange={onA}
            limit={limit}
        />
    );
    const swap =
        a || b ? (
            <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                    onA(b);
                    onB(a);
                }}
            >
                <HugeiconsIcon icon={ArrowDataTransferHorizontalIcon} />
                {t('Swap')}
            </Button>
        ) : null;
    const changed = (bare: boolean) => (
        <TextSource
            bare={bare}
            title="Changed"
            pad="md"
            what={t('the changed {{a}}', { a: what })}
            value={b}
            onChange={onB}
            limit={limit}
            extra={swap}
        />
    );
    const shownA = useDeferredValue(a);
    const shownB = useDeferredValue(b);
    const left = useMemo(() => (json ? canonicalJson(shownA) : shownA), [json, shownA]);
    const right = useMemo(() => (json ? canonicalJson(shownB) : shownB), [json, shownB]);
    const { space, fold, order } = ignore;
    const hasOwn = result !== undefined;
    const diff = useMemo(() => {
        if (hasOwn) return undefined;
        if (!tree) {
            const found = compareLines((left ?? '').split('\n'), (right ?? '').split('\n'), {
                space,
                fold,
            });
            return { ...found, count: found.added + found.removed };
        }
        if (!left?.trim() || !right?.trim()) return undefined;
        try {
            return jsonDiffView(left, right, { order, fold });
        } catch {
            return undefined;
        }
    }, [hasOwn, tree, left, right, space, fold, order]);
    const changes =
        a.trim() && b.trim() && (left === undefined || right === undefined) ? (
            <ResultEmpty
                title={t('The {{a}} isn’t valid JSON', {
                    a: t(left === undefined ? 'original' : 'changed text'),
                })}
                hint="Fix the JSON, or turn off Compare as JSON to compare the lines as they are"
            />
        ) : !a.trim() || !b.trim() ? (
            <ResultEmpty
                title="The changes will appear here"
                hint={
                    a.trim() || b.trim()
                        ? t('Paste the {{a}} {{b}} to compare', {
                              a: t(a.trim() ? 'changed' : 'original'),
                              b: what,
                          })
                        : t('Paste the original and the changed {{a}}', { a: what })
                }
            />
        ) : hasOwn ? (
            result
        ) : !diff ? (
            <ResultEmpty title="The changes will appear here" hint="Fix the JSON first" />
        ) : diff.count === 0 ? (
            <ResultEmpty title="No differences" hint="With these settings, both sides match" />
        ) : (
            <DiffView
                layout={view.layout}
                onLayout={view.setLayout}
                rows={diff.rows}
                unified={diff.unified}
                wrap={wrap}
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
                        aria-label={t('Show')}
                    >
                        <ToggleGroupItem value="a">{t('Original')}</ToggleGroupItem>
                        <ToggleGroupItem value="b">{t('Changed')}</ToggleGroupItem>
                        <ToggleGroupItem value="diff">{t('Changes')}</ToggleGroupItem>
                    </ToggleGroup>
                </PhoneTabs>
                {tab === 'diff' ? swap : null}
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
