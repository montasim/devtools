import {
    CheckmarkCircle02Icon,
    Delete02Icon,
    Files01Icon,
    LayoutTwoColumnIcon,
    PlayIcon,
    RefreshIcon,
    Search01Icon,
    SlidersHorizontalIcon,
    SmartphoneIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState, type ReactNode } from 'react';
import { PanelRightIcon, SquareGridIcon } from '@/lib/icons';

import { RunModeNote } from '@/components/page-types/run-mode-note';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    CodeBlock,
    Pane,
    PaneRow,
    PhoneTabs,
    Placeholder,
    StatusNote,
    Token,
} from '@/components/ui/code';
import {
    AddressBar,
    Completion,
    Completions,
    ConsoleLine,
    EditorBody,
    EditorColumn,
    EditorPath,
    EditorTab,
    EditorTabs,
    EditorText,
    Explorer,
    ExplorerFile,
    ExplorerHeading,
    ExplorerItem,
    LivePreview,
    Minimap,
    OutputPanel,
    OutputTab,
    SampleButton,
    ToolbarIcon,
} from '@/components/ui/ide';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { nodeText } from '@/lib/text-find';
import type { HistorySeed } from '@/lib/tool-history';

const RAIL = [
    { label: 'Explorer', icon: Files01Icon },
    { label: 'Search', icon: Search01Icon },
    { label: 'Run', icon: PlayIcon },
    { label: 'Editor settings', icon: SlidersHorizontalIcon },
];

const STATES: ToolStates = {
    work: {
        title: 'Running',
        steps: [
            { label: 'Start the sandbox', seconds: 1 },
            { label: 'Run script.js', seconds: 3 },
            { label: 'Collect the output', seconds: 0.6 },
        ],
    },
    error: {
        title: 'Uncaught ReferenceError',
        detail: 'count is not defined (script.js, line 5). The line is underlined in the editor and listed under Problems.',
        action: 'Go to line 5',
    },
    warning: {
        title: 'Script stopped',
        detail: 'It ran for 5 seconds without finishing, probably a loop that never ends.',
    },
};

const FILES = [
    { name: 'index.html', color: '#e34c26' },
    { name: 'style.css', color: '#2965f1' },
    { name: 'script.js', color: '#d4a72c' },
];

const SCRIPT = [
    <>
        <Token kind="keyword">let</Token> count = <Token kind="number">0</Token>;
    </>,
    <>
        <Token kind="keyword">const</Token> btn = document.querySelector(
        <Token kind="string">"button"</Token>);
    </>,
    '',
    <>
        btn.addEventListener(<Token kind="string">"click"</Token>, () =&gt; {'{'}
    </>,
    '  count++;',
    <>
        {'  btn.textContent = '}
        <Token kind="string">"Clicked "</Token> + count;
    </>,
    '  console.log(count);',
    '});',
];

type Variant = {
    files: { name: string; color: string }[];
    path: string;
    lines: ReactNode[];
    preview: boolean;
    console: string[];
    language: string;
};

const VARIANTS: Record<string, Variant> = {
    'javascript-playground': {
        files: [{ name: 'script.js', color: '#d4a72c' }],
        path: 'script.js › total',
        lines: [
            <>
                <Token kind="keyword">const</Token> prices = [<Token kind="number">12</Token>,{' '}
                <Token kind="number">8.5</Token>, <Token kind="number">20</Token>];
            </>,
            <>
                <Token kind="keyword">const</Token> total = prices.reduce((sum, p) =&gt; sum + p,{' '}
                <Token kind="number">0</Token>);
            </>,
            <>
                console.log(<Token kind="string">"Total:"</Token>, total);
            </>,
            'console.table(prices);',
        ],
        preview: false,
        console: ['Total: 40.5', '┌ (index) │ Values ┐', '│ 0 │ 12 │ 1 │ 8.5 │ 2 │ 20 │'],
        language: 'JavaScript',
    },
    'code-playground': {
        files: [{ name: 'index.html', color: '#e34c26' }],
        path: 'index.html › body › button',
        lines: [
            <>
                &lt;<Token kind="keyword">style</Token>&gt;button {'{'} padding:{' '}
                <Token kind="number">8px 14px</Token>; {'}'}&lt;/<Token kind="keyword">style</Token>
                &gt;
            </>,
            <>
                &lt;<Token kind="keyword">button</Token>&gt;Clicked <Token kind="number">0</Token>
                &lt;/<Token kind="keyword">button</Token>&gt;
            </>,
            <>
                &lt;<Token kind="keyword">script</Token>&gt;
            </>,
            '  let n = 0;',
            <>
                {'  '}document.querySelector(<Token kind="string">"button"</Token>).onclick = (e)
                =&gt;
            </>,
            <>
                {'    '}e.target.textContent = <Token kind="string">"Clicked "</Token> + ++n;
            </>,
            <>
                &lt;/<Token kind="keyword">script</Token>&gt;
            </>,
        ],
        preview: true,
        console: [],
        language: 'HTML',
    },
};

const OTHER_FILES: Record<string, string> = {
    'index.html': '<button>Clicked 0</button>\n<script src="script.js"></script>',
    'style.css': 'button { padding: 8px 14px; }',
};

function matchCount(lines: ReactNode[] | undefined, file: string, query: string) {
    const word = query.trim().toLowerCase();
    if (!word) return 0;
    const text = (lines ? lines.map(nodeText).join('\n') : (OTHER_FILES[file] ?? '')).toLowerCase();
    return text.split(word).length - 1;
}

console.assert(matchCount(SCRIPT, 'script.js', 'count') === 4, 'search counts script matches');
console.assert(matchCount(undefined, 'index.html', 'count') === 0, 'search counts other files');

type EditorView = { wrap: boolean; minimap: boolean; numbers: boolean };

function editor(
    view: EditorView,
    variant: Variant | undefined,
    current: string,
    choose: (name: string) => void,
) {
    return (
        <Pane>
            <EditorTabs>
                {variant ? (
                    <EditorTab active>{current}</EditorTab>
                ) : (
                    <>
                        {FILES.map((file) => (
                            <EditorTab
                                key={file.name}
                                active={file.name === current}
                                onClick={() => choose(file.name)}
                            >
                                {file.name === 'script.js' ? 'script.js ●' : file.name}
                            </EditorTab>
                        ))}
                    </>
                )}
            </EditorTabs>
            <EditorPath>{variant?.path ?? 'script.js › btn.addEventListener'}</EditorPath>
            <EditorBody>
                <EditorText>
                    <CodeBlock
                        lines={variant?.lines ?? SCRIPT}
                        wrap={view.wrap}
                        numbered={view.numbers}
                    />
                    {variant ? null : (
                        <Completions>
                            <Completion detail="string" active>
                                textContent
                            </Completion>
                            <Completion>toggleAttribute</Completion>
                            <Completion>title</Completion>
                        </Completions>
                    )}
                </EditorText>
                {view.minimap ? <Minimap /> : null}
            </EditorBody>
        </Pane>
    );
}

const HISTORY: HistorySeed[] = [
    { label: 'Open script.js', kind: 'open', minutesAgo: 1500 },
    { label: 'Add count()', kind: 'edit', minutesAgo: 30 },
    { label: 'Run', kind: 'run', minutesAgo: 28 },
    { label: 'Fix line 5', kind: 'edit', minutesAgo: 11 },
    { label: 'Run', kind: 'run', minutesAgo: 10 },
];

export function DevCodePage({ title = 'HTML / CSS / JS playground', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const [panel, setPanel] = useState('Explorer');
    const [open, setOpen] = useState('');
    const [runs, setRuns] = useState(0);
    const variant = identity ? VARIANTS[identity.id] : undefined;
    const files = variant?.files ?? FILES;
    const current = open || (variant?.files[0]?.name ?? 'script.js');
    const consoleLines = variant ? variant.console : ['1', '2', '3'];
    const [layout, setLayout] = useState('split');
    const [phoneView, setPhoneView] = useState('code');
    const [search, setSearch] = useState('count');
    const [live, setLive] = useState(true);
    const [format, setFormat] = useState(true);
    const [settings, setSettings] = useState<Record<string, boolean>>({
        'Word wrap': false,
        Minimap: true,
        'Line numbers': true,
    });
    const view = (minimap: boolean): EditorView => ({
        wrap: settings['Word wrap'] === true,
        minimap: minimap && settings.Minimap === true,
        numbers: settings['Line numbers'] === true,
    });
    const hasPreview = !variant || variant.preview;
    const preview = (width: 'desktop' | 'tablet' | 'phone') => (
        <LivePreview
            width={width}
            toolbar={
                <>
                    <ToolbarIcon icon={RefreshIcon} label="Reload preview" />
                    <AddressBar>{live ? 'preview' : 'preview · paused until Run'}</AddressBar>
                    <ToolbarIcon icon={SmartphoneIcon} label="Phone size" />
                </>
            }
        >
            <SampleButton>{runs ? `Run ${runs + 1} · clicked 0` : 'Clicked 3'}</SampleButton>
        </LivePreview>
    );
    const output = (
        <OutputPanel
            tabs={
                <>
                    <OutputTab active>CONSOLE · {consoleLines.length}</OutputTab>
                    <OutputTab>PROBLEMS · 0</OutputTab>
                </>
            }
            actions={<ToolbarIcon icon={Delete02Icon} label="Clear console" />}
        >
            {consoleLines.map((line) => (
                <ConsoleLine key={line} source={variant ? 'script.js:3' : 'script.js:7'}>
                    {line}
                </ConsoleLine>
            ))}
        </OutputPanel>
    );
    return (
        <ToolWorkspace
            history={
                variant
                    ? [
                          { label: `Open ${current}`, kind: 'open', minutesAgo: 12 },
                          { label: 'Run', kind: 'run', minutesAgo: 2 },
                      ]
                    : HISTORY
            }
            state={state}
            states={
                variant
                    ? {
                          work: {
                              title: 'Running',
                              steps: [
                                  { label: 'Start the sandbox', seconds: 1 },
                                  { label: `Run ${current}`, seconds: 2 },
                              ],
                          },
                          error: {
                              title: 'Script error',
                              detail: `${current} threw an error. The line is underlined in the editor and listed under Problems.`,
                          },
                          warning: STATES.warning,
                      }
                    : STATES
            }
            title={title}
            tasks={tasks ?? [{ label: title }]}
            rail={RAIL.map((item) => ({
                ...item,
                active: item.label === panel,
                onClick: () => setPanel(item.label),
            }))}
            railLabel="Playground tools"
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [{ label: 'Project as ZIP' }, { label: 'Single HTML file' }],
            }}
            options={
                <>
                    <Button size="sm" onClick={() => setRuns(runs + 1)}>
                        <HugeiconsIcon icon={PlayIcon} />
                        Run
                    </Button>
                    <Label kind="inline">
                        <Checkbox
                            checked={live}
                            onCheckedChange={(next) => setLive(next === true)}
                        />
                        Run as I type
                    </Label>
                    <Label kind="inline">
                        <Checkbox
                            checked={format}
                            onCheckedChange={(next) => setFormat(next === true)}
                        />
                        Format on save
                    </Label>
                    <BarSpacer />
                    <ToggleGroup
                        type="single"
                        value={layout}
                        onValueChange={(next) => next && setLayout(next)}
                        aria-label="Layout"
                    >
                        <ToggleGroupItem value="split" aria-label="Side by side">
                            <HugeiconsIcon icon={LayoutTwoColumnIcon} />
                        </ToggleGroupItem>
                        <ToggleGroupItem value="right" aria-label="Preview on the right">
                            <HugeiconsIcon icon={PanelRightIcon} />
                        </ToggleGroupItem>
                        <ToggleGroupItem value="grid" aria-label="Grid">
                            <HugeiconsIcon icon={SquareGridIcon} />
                        </ToggleGroupItem>
                    </ToggleGroup>
                </>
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
                                aria-label="Show"
                            >
                                <ToggleGroupItem value="code">Code</ToggleGroupItem>
                                <ToggleGroupItem value="preview">Preview</ToggleGroupItem>
                                <ToggleGroupItem value="console">
                                    Console · {consoleLines.length}
                                </ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                        {phoneView === 'console' ? (
                            output
                        ) : phoneView === 'preview' ? (
                            hasPreview ? (
                                preview('phone')
                            ) : (
                                <Placeholder>
                                    This script has no page to preview. Its output is under Console.
                                </Placeholder>
                            )
                        ) : (
                            editor(view(false), variant, current, setOpen)
                        )}
                    </Pane>
                ) : (
                    <PaneRow>
                        {layout === 'right' ? null : (
                            <Explorer size={size === 'tablet' ? 'sm' : 'md'}>
                                {panel === 'Search' ? (
                                    <>
                                        <ExplorerHeading>Search</ExplorerHeading>
                                        <Input
                                            icon={Search01Icon}
                                            width="full"
                                            value={search}
                                            onChange={(event) => setSearch(event.target.value)}
                                            aria-label="Search in files"
                                        />
                                        {search.trim() ? (
                                            files.map((file) => {
                                                const count = matchCount(
                                                    variant
                                                        ? variant.lines
                                                        : file.name === 'script.js'
                                                          ? SCRIPT
                                                          : undefined,
                                                    file.name,
                                                    search,
                                                );
                                                return (
                                                    <ExplorerItem key={file.name}>
                                                        {file.name} · {count}{' '}
                                                        {count === 1 ? 'match' : 'matches'}
                                                    </ExplorerItem>
                                                );
                                            })
                                        ) : (
                                            <ExplorerItem>
                                                Type a word to find it in every file
                                            </ExplorerItem>
                                        )}
                                    </>
                                ) : panel === 'Run' ? (
                                    <>
                                        <ExplorerHeading>Run</ExplorerHeading>
                                        <ExplorerItem>
                                            {runs
                                                ? `Ran ${runs} times · last just now`
                                                : 'Last run 12:04'}
                                        </ExplorerItem>
                                        <ExplorerItem>Runs in a sandboxed frame</ExplorerItem>
                                        <ExplorerItem>Stops after 5 s</ExplorerItem>
                                    </>
                                ) : panel === 'Editor settings' ? (
                                    <>
                                        <ExplorerHeading>Editor settings</ExplorerHeading>
                                        {['Word wrap', 'Minimap', 'Line numbers'].map((name) => (
                                            <Label key={name} kind="inline">
                                                <Checkbox
                                                    checked={settings[name] === true}
                                                    onCheckedChange={(next) =>
                                                        setSettings({
                                                            ...settings,
                                                            [name]: next === true,
                                                        })
                                                    }
                                                />
                                                {name}
                                            </Label>
                                        ))}
                                    </>
                                ) : (
                                    <>
                                        <ExplorerHeading>Explorer</ExplorerHeading>
                                        {files.map((file) => (
                                            <ExplorerFile
                                                key={file.name}
                                                color={file.color}
                                                active={file.name === current}
                                                onClick={() => setOpen(file.name)}
                                                modified={!variant && file.name === 'script.js'}
                                            >
                                                {file.name}
                                            </ExplorerFile>
                                        ))}
                                        {variant ? null : (
                                            <>
                                                <ExplorerHeading>Libraries</ExplorerHeading>
                                                <ExplorerItem>+ Add from a CDN</ExplorerItem>
                                            </>
                                        )}
                                        <ExplorerHeading>Outline</ExplorerHeading>
                                        {(variant ? ['prices', 'total'] : ['count', 'btn']).map(
                                            (name) => (
                                                <ExplorerItem key={name}>{name}</ExplorerItem>
                                            ),
                                        )}
                                    </>
                                )}
                            </Explorer>
                        )}
                        <EditorColumn>
                            {layout === 'grid' ? (
                                <>
                                    {editor(view(true), variant, current, setOpen)}
                                    {hasPreview ? preview('phone') : null}
                                </>
                            ) : (
                                <PaneRow>
                                    {editor(view(true), variant, current, setOpen)}
                                    {hasPreview ? preview(size) : null}
                                </PaneRow>
                            )}
                            {output}
                        </EditorColumn>
                    </PaneRow>
                )
            }
            status={
                <>
                    <StatusNote icon={CheckmarkCircle02Icon}>No problems</StatusNote>
                    <StatusNote>{variant?.language ?? 'JavaScript'}</StatusNote>
                    <BarSpacer />
                    {identity?.id === 'code-playground' ? <RunModeNote /> : null}
                    <StatusNote>
                        {runs ? `Ran ${runs} times` : variant ? 'Ln 1, Col 1' : 'Ln 6, Col 31'}
                    </StatusNote>
                    {live ? null : <StatusNote tone="warning">Paused · press Run</StatusNote>}
                    <StatusNote>{format ? 'Spaces: 2 · formats on save' : 'Spaces: 2'}</StatusNote>
                    <StatusNote>UTF-8</StatusNote>
                </>
            }
        />
    );
}
