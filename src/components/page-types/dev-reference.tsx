import { Delete02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { DevRefDetails } from '@/components/page-types/dev-ref-details';
import { DevRefList } from '@/components/page-types/dev-ref-list';
import { DevRefStatus } from '@/components/page-types/dev-ref-status';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SettingFields } from '@/components/ui/tool-settings';
import { InspectorField } from '@/components/ui/workspace';
import { useRefList } from '@/hooks/use-ref-list';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { REF_PAGES, refCsv, refKey, type RefPage } from '@/lib/dev-ref';
import { downloadBlob, downloadText } from '@/lib/download';
import { docx } from '@/lib/file-formats';
import { fileNameFor } from '@/lib/shown-result';
import { DEV_REF_GUIDES } from '@/lib/dev-guides';
import { ownFields } from '@/lib/tool-settings';
import { t } from '@/lib/language';

const FIRST = 'http-status-codes';
const FALLBACK: RefPage = { noun: { one: 'entry', many: 'entries' } };

export function DevReferencePage({ title = 'HTTP status codes', tasks, state }: PageTypeProps) {
    const id = useToolIdentity()?.id ?? FIRST;
    const page = REF_PAGES[id] ?? FALLBACK;
    const { noun } = page;
    const { shown, run, clearKeys } = useRefList(id);
    const [chosen, setChosen] = useState<{ key: string }>();
    const [typed, setTyped] = useState('');
    const { entries } = shown;
    const entry = entries.find((one) => refKey(one) === chosen?.key) ?? entries[0];
    const beside = id !== 'emoji';
    const keyboard = id === 'keyboard-inspector';
    const inspectorLabel = beside && !keyboard ? 'Settings' : 'Details';
    const states: ToolStates = {
        work: {
            title: t('Loading the {{a}}', { a: noun.many }),
            steps: [{ label: 'Load the list', seconds: 1 }],
        },
        error: {
            title: t('The {{a}} didn’t load', { a: noun.many }),
            detail: run.error?.detail ?? 'Reload the page and try again.',
            action: 'Try again',
            onAction: run.retry,
        },
        warning: { title: 'Part of the list', detail: 'Search to narrow it down.' },
    };
    const file = (extension: string) => fileNameFor(title, extension);
    const downloads: Record<string, () => void> = {
        CSV: () => downloadText(file('csv'), `${refCsv(entries)}\n`, 'text/csv'),
        JSON: () =>
            downloadText(file('json'), JSON.stringify(entries, null, 2), 'application/json'),
        'Word (.docx)': () =>
            downloadBlob(
                file('docx'),
                docx(entries.map(({ value, name, detail }) => `${value} · ${name} · ${detail}`)),
            ),
    };
    const failed = beside && run.status === 'error';
    return (
        <ToolWorkspace
            run={run.tool ? run : undefined}
            history={[]}
            guide={DEV_REF_GUIDES[id]}
            state={(!state || state === 'ready') && failed ? 'error' : state}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: Object.entries(downloads).map(([label, onSelect]) => ({ label, onSelect })),
            }}
            sheetTitle={inspectorLabel}
            opened={chosen}
            settingsFirst
            keepInspector
            optionsRight={beside}
            idle={!entries.length}
            options={
                keyboard ? (
                    <InspectorField label="Type here on a phone">
                        <Input
                            width="full"
                            placeholder={t('Opens the on-screen keyboard')}
                            aria-label={t('Type here on a phone')}
                            autoComplete="off"
                            value={typed}
                            onChange={(event) => setTyped(event.target.value)}
                        />
                    </InspectorField>
                ) : id === FIRST ? (
                    <SettingFields fields={ownFields(FIRST)} />
                ) : undefined
            }
            main={
                <DevRefList
                    refs={shown}
                    page={page}
                    keyboard={keyboard}
                    picked={entry && refKey(entry)}
                    onPick={(key) => setChosen({ key })}
                />
            }
            status={
                <>
                    <DevRefStatus
                        refs={shown}
                        page={page}
                        note={
                            keyboard
                                ? 'The last 50 are kept until you leave'
                                : 'Pick an entry to see its details'
                        }
                    />
                    {keyboard && entries.length ? (
                        <Button variant="ghost" size="sm" onClick={clearKeys}>
                            <HugeiconsIcon icon={Delete02Icon} />
                            {t('Clear')}
                        </Button>
                    ) : null}
                </>
            }
            inspectorLabel={inspectorLabel}
            inspector={<DevRefDetails refs={shown} page={page} entry={entry} />}
        />
    );
}
