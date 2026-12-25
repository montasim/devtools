import { useMemo, useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { RegexItems } from '@/components/page-types/regex-items';
import { RegexOptions } from '@/components/page-types/regex-options';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import {
    CodeBlock,
    CodeSurface,
    CopyButton,
    Pane,
    PaneRow,
    PhoneTabs,
    StatusNote,
} from '@/components/ui/code';
import { TextSource } from '@/components/ui/text-source';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer } from '@/components/ui/workspace';
import { useDelayed } from '@/hooks/use-delayed';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { useToolText } from '@/hooks/use-tool-text';
import { downloadText } from '@/lib/download';
import { REGEX_PAGES, regexCsv, regexView } from '@/lib/regex-view';
import { fileNameFor } from '@/lib/shown-result';
import { clipForPreview } from '@/lib/text-tools';
import { ownFields } from '@/lib/tool-settings';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { DEV_REF_GUIDES } from '@/lib/dev-guides';
import { toolDefinition } from '@/tools/index';
import { t } from '@/lib/language';

const NO_VALUES: Record<string, ToolValue> = {};
const TESTER = 'regex-tester';

export function RegexPage({
    id,
    title = 'Regex tester',
    tasks,
    state,
}: PageTypeProps & { id: string }) {
    const page = REGEX_PAGES[id] ?? { items: 'Matches', one: 'match', json: 'JSON' };
    const values = useToolValuesStore((store) => store.tools[id] ?? NO_VALUES);
    const { text, setText, tool } = useToolText(id, toolDefinition(id));
    const [phoneView, setPhoneView] = useState('text');
    const [reference, setReference] = useState(false);
    const [jump, setJump] = useState<{ line: number; at: number }>();
    const pattern =
        values.pattern ?? ownFields(id).find((field) => field.key === 'pattern')?.i ?? '';
    const run = useToolRun(tool, pattern === '' ? '' : text, values);
    const slow = useDelayed(run.status === 'work', 300);
    const found = run.status === 'error' ? undefined : (run.result ?? run.previous);
    const view = useMemo(
        () => (found === undefined || !text ? undefined : regexView(id, found)),
        [id, found, text],
    );
    const waiting =
        pattern === ''
            ? 'Type a pattern to start'
            : run.status === 'error'
              ? 'The pattern didn’t run'
              : 'Paste or type the text to test';
    const states: ToolStates = {
        work: { title: 'Running the pattern', steps: [{ label: 'Match the text', seconds: 2 }] },
        error: runMessage(run),
        warning: { title: 'Long text', detail: 'Results update after you stop typing.' },
    };
    const file = (extension: string) => fileNameFor(title, extension);
    const downloads: Record<string, (() => void) | undefined> = {
        [`${page.items} as text`]: view && (() => downloadText(file('txt'), view.list)),
        [`${page.items} as CSV`]:
            view && (() => downloadText(file('csv'), regexCsv(view), 'text/csv')),
        [page.json]:
            view &&
            (() =>
                downloadText(
                    file('json'),
                    JSON.stringify(run.result, null, 2),
                    'application/json',
                )),
        ...(id === TESTER
            ? {
                  'Changed text':
                      view?.changed === undefined
                          ? undefined
                          : () => downloadText(file('txt'), view.changed ?? ''),
              }
            : {}),
    };
    const source = (bare: boolean) => (
        <TextSource
            title="Text"
            bare={bare}
            value={text}
            onChange={setText}
            marks={view?.marks}
            jumpTo={jump}
        />
    );
    const preview = view?.changed === undefined ? undefined : clipForPreview(view.changed);
    const changed = preview ? (
        <Pane title="Result" actions={<CopyButton text={view?.changed} />}>
            <CodeSurface>
                <CodeBlock
                    wrap
                    lines={[...preview.text.split('\n'), ...(preview.rest ? [preview.rest] : [])]}
                />
            </CodeSurface>
        </Pane>
    ) : null;
    const items = (
        <RegexItems
            title={page.items}
            view={view}
            waiting={waiting}
            reference={reference}
            onJump={(line) => {
                setPhoneView('text');
                setJump({ line: line - 1, at: Date.now() });
            }}
        />
    );
    return (
        <ToolWorkspace
            run={run}
            fields={ownFields(id)}
            history={[]}
            guide={DEV_REF_GUIDES[id]}
            state={
                state && state !== 'ready'
                    ? state
                    : run.status === 'error'
                      ? 'error'
                      : slow
                        ? 'work'
                        : 'ready'
            }
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: Object.entries(downloads).map(([label, onSelect]) => ({ label, onSelect })),
            }}
            exactFormats
            idle={!view}
            sheetTitle="Settings"
            settingsFirst
            keepInspector
            optionsRight
            hints={{ pattern: '\\d+', replace: '$1, $<name> or $&' }}
            options={
                id === TESTER ? (
                    <RegexOptions
                        reference={reference}
                        onReference={() => {
                            setReference(!reference);
                            if (!reference) setPhoneView('items');
                        }}
                    />
                ) : undefined
            }
            main={(size) =>
                size === 'phone' ? (
                    <Pane>
                        <PhoneTabs>
                            <ToggleGroup
                                type="single"
                                width="full"
                                value={phoneView}
                                onValueChange={(next) => next && setPhoneView(next)}
                                aria-label={t('Show')}
                            >
                                <ToggleGroupItem value="text">{t('Text')}</ToggleGroupItem>
                                <ToggleGroupItem value="items">
                                    {view
                                        ? `${page.items} · ${view.count.toLocaleString('en')}`
                                        : page.items}
                                </ToggleGroupItem>
                                {changed ? (
                                    <ToggleGroupItem value="changed">{t('Result')}</ToggleGroupItem>
                                ) : null}
                            </ToggleGroup>
                        </PhoneTabs>
                        {phoneView === 'items' ? (
                            <CodeSurface pad="none">{items}</CodeSurface>
                        ) : phoneView === 'changed' && changed ? (
                            changed
                        ) : (
                            source(true)
                        )}
                    </Pane>
                ) : changed ? (
                    <PaneRow>
                        {source(false)}
                        {changed}
                    </PaneRow>
                ) : (
                    source(false)
                )
            }
            status={
                <>
                    <StatusNote>{view ? run.summary.join(' · ') || '…' : waiting}</StatusNote>
                    <BarSpacer />
                    <StatusNote>{t('Updates as you type')}</StatusNote>
                </>
            }
            inspectorLabel="Settings"
            inspector={(size) => (size === 'phone' ? undefined : items)}
        />
    );
}
