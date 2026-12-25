import { LayoutTwoColumnIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { PlaygroundEditor } from '@/components/page-types/playground-editor';
import { PlaygroundOutput } from '@/components/page-types/playground-output';
import { PlaygroundPanel } from '@/components/page-types/playground-panel';
import { PlaygroundPreview } from '@/components/page-types/playground-preview';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Pane, PaneRow, PhoneTabs, StatusNote } from '@/components/ui/code';
import { EditorColumn } from '@/components/ui/ide';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { SettingFields } from '@/components/ui/tool-settings';
import { BarSpacer, InspectorField, InspectorSection } from '@/components/ui/workspace';
import { useAppShortcut } from '@/hooks/use-app-shortcut';
import { usePlayground } from '@/hooks/use-playground';
import { useSandbox } from '@/hooks/use-sandbox';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { downloadBlob, downloadText } from '@/lib/download';
import { zip } from '@/lib/file-formats';
import { SquareGridIcon } from '@/lib/icons';
import { exportedPage } from '@/lib/playground/page';
import type { FileKey } from '@/lib/playground/files';
import { resultActions } from '@/lib/result-actions';
import { fileNameFor } from '@/lib/shown-result';
import { DEV_REF_GUIDES } from '@/lib/dev-guides';
import { ownFields } from '@/lib/tool-settings';
import { t } from '@/lib/language';

const TYPING_MS = 700;

const STATES: ToolStates = {
    work: { title: 'Running', steps: [{ label: 'Run the code', seconds: 1 }] },
    error: { title: 'The page didn’t load', detail: 'Reload and try again.' },
    warning: { title: 'Script stopped', detail: 'It ran too long without finishing.' },
};

const bytes = (text: string) => new TextEncoder().encode(text);

export function DevCodePage({ title = 'HTML / CSS / JS playground', tasks, state }: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'html-css-js-playground';
    const playground = usePlayground(id);
    const sandbox = useSandbox();
    const [layout, setLayout] = useState('split');
    const [phoneView, setPhoneView] = useState('code');
    const [jump, setJump] = useState<{ line: number; at: number }>();
    const { files, code, libraries, auto, empty, preview } = playground;
    const { start, reset, run } = sandbox;
    const { html, css, js } = code;
    const linked = libraries.join('\n');
    const runNow = () => {
        if (!empty) void start(code, libraries);
    };

    useEffect(() => {
        if (empty) {
            reset();
            return;
        }
        if (!auto) return;
        const timer = window.setTimeout(
            () => void start({ html, css, js }, linked.split('\n').filter(Boolean)),
            TYPING_MS,
        );
        return () => window.clearTimeout(timer);
    }, [auto, empty, html, css, js, linked, start, reset]);

    useEffect(() => {
        const handle = (event: KeyboardEvent) => {
            if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.repeat) return;
            event.preventDefault();
            event.stopPropagation();
            runNow();
        };
        window.addEventListener('keydown', handle, true);
        return () => window.removeEventListener('keydown', handle, true);
    });

    const save = async () => {
        if (playground.format) await playground.formatAll();
        requestAnimationFrame(() => resultActions()?.save?.());
    };
    useAppShortcut('Save to Library', () => void save(), {
        enabled: playground.format,
        first: true,
    });

    const jumpTo = (key: FileKey, line: number) => {
        playground.open(key);
        setPhoneView('code');
        setJump({ line: line - 1, at: Date.now() });
    };
    const jumpToName = (name: string, line: number) => {
        const file = files.find((one) => one.name === name);
        if (file) jumpTo(file.key, line);
    };
    const file = (extension: string) => fileNameFor(title, extension);
    const page = () => exportedPage(code, libraries, true);
    const consoleText = (run?.lines ?? []).map(({ text }) => text).join('\n');
    const downloads: Record<string, (() => void) | undefined> = !preview
        ? {
              'JavaScript file': () => downloadText(file('js'), js, 'text/javascript'),
              'Console output': consoleText
                  ? () => downloadText(file('txt'), consoleText)
                  : undefined,
          }
        : {
              ...(files.length > 1
                  ? {
                        'Project as ZIP': () =>
                            downloadBlob(
                                file('zip'),
                                zip(
                                    files
                                        .filter(({ key }) => key === 'html' || code[key])
                                        .map(({ key, name }) => ({
                                            name,
                                            data: bytes(
                                                key === 'html'
                                                    ? exportedPage(code, libraries, false)
                                                    : code[key],
                                            ),
                                        })),
                                ),
                            ),
                    }
                  : {}),
              'Single HTML file': () => downloadText(file('html'), page(), 'text/html'),
          };
    const problems = (run?.lines ?? []).filter(({ level }) => level === 'error').length;
    const editor = <PlaygroundEditor playground={playground} jump={jump} />;
    const panel = (
        <PlaygroundPanel playground={playground} sandbox={sandbox} onRun={runNow} onJump={jumpTo} />
    );
    const layoutChoice = preview ? (
        <InspectorSection>
            <InspectorField label="Layout" inline>
                <ToggleGroup
                    type="single"
                    value={layout}
                    onValueChange={(next) => next && setLayout(next)}
                    aria-label={t('Layout')}
                >
                    <ToggleGroupItem value="split" aria-label={t('Side by side')}>
                        <HugeiconsIcon icon={LayoutTwoColumnIcon} />
                    </ToggleGroupItem>
                    <ToggleGroupItem value="grid" aria-label={t('Stacked')}>
                        <HugeiconsIcon icon={SquareGridIcon} />
                    </ToggleGroupItem>
                </ToggleGroup>
            </InspectorField>
        </InspectorSection>
    ) : null;
    return (
        <ToolWorkspace
            history={[]}
            guide={DEV_REF_GUIDES[id]}
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            onSave={() => void save()}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: Object.entries(downloads).map(([label, onSelect]) => ({ label, onSelect })),
            }}
            exactFormats
            idle={empty}
            sheetTitle="Settings"
            settingsFirst
            keepInspector
            optionsRight
            options={<SettingFields fields={ownFields(id)} />}
            main={(size) => {
                const phone = size === 'phone';
                const shownPreview = preview ? (
                    <PlaygroundPreview
                        sandbox={sandbox}
                        width={phone || layout === 'grid' ? 'phone' : size}
                        hidden={phone && phoneView !== 'preview'}
                        onRun={runNow}
                    />
                ) : null;
                const output = (
                    <PlaygroundOutput
                        sandbox={sandbox}
                        unseen={!preview}
                        fill={phone}
                        hidden={phone && phoneView !== 'console'}
                        onJump={jumpToName}
                    />
                );
                return phone ? (
                    <Pane>
                        <PhoneTabs>
                            <ToggleGroup
                                type="single"
                                width="full"
                                value={phoneView}
                                onValueChange={(next) => next && setPhoneView(next)}
                                aria-label={t('Show')}
                            >
                                <ToggleGroupItem value="code">{t('Code')}</ToggleGroupItem>
                                {preview ? (
                                    <ToggleGroupItem value="preview">
                                        {t('Preview')}
                                    </ToggleGroupItem>
                                ) : null}
                                <ToggleGroupItem value="console">
                                    {t('Console ·')} {run?.lines.length ?? 0}
                                </ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                        {phoneView === 'code' ? editor : null}
                        {shownPreview}
                        {output}
                    </Pane>
                ) : (
                    <EditorColumn>
                        {layout === 'grid' ? (
                            <>
                                {editor}
                                {shownPreview}
                            </>
                        ) : (
                            <PaneRow>
                                {editor}
                                {shownPreview}
                            </PaneRow>
                        )}
                        {output}
                    </EditorColumn>
                );
            }}
            inspectorLabel="Settings"
            inspector={(size) => (
                <>
                    {size === 'phone' ? null : layoutChoice}
                    {panel}
                </>
            )}
            status={
                <>
                    <StatusNote tone={problems ? 'danger' : undefined}>
                        {!run
                            ? t('Nothing has run yet')
                            : run.status === 'stopped'
                              ? t('Stopped')
                              : problems
                                ? `${problems} ${problems === 1 ? 'error' : 'errors'}`
                                : t('No errors')}
                    </StatusNote>
                    <StatusNote>{playground.file?.language}</StatusNote>
                    <BarSpacer />
                    <StatusNote>
                        {auto ? t('Runs as you type') : t('Runs when you press Run or Ctrl+Enter')}
                    </StatusNote>
                </>
            }
        />
    );
}
