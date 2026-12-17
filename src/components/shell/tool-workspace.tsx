import { useStillPreview } from '@/hooks/use-still-preview';
import { useSearch } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';

import { ToolGuideDialog } from '@/components/shell/tool-guide-dialog';
import { ToolTour } from '@/components/shell/tool-tour';
import { ToolNotice } from '@/components/shell/tool-notice';
import { ToolShareDialog } from '@/components/shell/tool-share-dialog';
import { GoToLineDialog } from '@/components/shell/go-to-line-dialog';
import { useToolShortcuts } from '@/hooks/use-tool-shortcuts';
import { ToolTaskBar } from '@/components/shell/tool-task-bar';
import { AiBar } from '@/components/ui/ai-dock';
import { useChatLink } from '@/hooks/use-chat-link';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { ApiView } from '@/components/ui/api-view';
import { apiFor } from '@/lib/api-docs';
import { ToolValuesContext, type ToolValue } from '@/hooks/use-tool-values';
import { FIT_PERCENT, ZoomContext, type Zoom } from '@/hooks/use-zoom';
import {
    FORM_PAGE_TYPES,
    isNeeded,
    isSecretField,
    layoutSettings,
    settingsFor,
    type SettingField,
} from '@/lib/tool-settings';
import {
    CanvasHint,
    CodeResult,
    FormResult,
    PaperResult,
    SettingControl,
    SettingsNote,
    ToolForm,
} from '@/components/ui/tool-settings';
import { DropZone, Notice, NoticeLayout } from '@/components/ui/state';
import { WorkOverlay } from '@/components/ui/work-card';
import { useToolHistory } from '@/hooks/use-tool-history';
import type { HistorySeed } from '@/lib/tool-history';
import {
    BarDivider,
    BarSpacer,
    FileChip,
    Inspector,
    InspectorSection,
    KeyValue,
    OptionsStrip,
    SettingsSheet,
    StatusBar,
    StripTitle,
    ToolRail,
    WorkspaceBody,
    WorkspaceFrame,
    WorkspaceMain,
} from '@/components/ui/workspace';
import {
    CropIcon,
    DropletIcon,
    FrameIcon,
    HighlighterIcon,
    Layers01Icon,
    Layers02Icon,
    MagicWand01Icon,
    ScissorIcon,
    SlidersHorizontalIcon,
    SquareIcon,
    StickerIcon,
    TextFontIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useWorkProgress, type WorkPlan, type WorkProgress } from '@/hooks/use-work-progress';
import { useWorkspaceSize, type WorkspaceSize } from '@/hooks/use-workspace-size';
import { useToolValuesStore } from '@/stores/tool-values';

export type ToolState = 'ready' | 'empty' | 'work' | 'error' | 'warning' | 'readonly';

type Message = { title: string; detail: string; action?: string; onAction?: () => void };

export type ToolStates = {
    drop?: ComponentProps<typeof DropZone>;
    empty?: ReactNode;
    work: WorkPlan;
    error: Message;
    warning: Message;
};

type ToolWorkspaceProps = Omit<
    ComponentProps<typeof ToolTaskBar>,
    'size' | 'inspectorOpen' | 'onToggleInspector' | 'ready' | 'readOnly' | 'history'
> & {
    state?: ToolState;
    states?: ToolStates;
    rail?: ComponentProps<typeof ToolRail>['items'];
    railLabel?: string;
    options?: ReactNode;
    sheetTitle?: string;
    main: ReactNode | ((size: WorkspaceSize) => ReactNode);
    status?: ReactNode;
    inspector?: ReactNode;
    inspectorLabel?: string;
    keepInspector?: boolean;
    hints?: Record<string, string>;
    fitPercent?: number;
    history?: HistorySeed[];
    fields?: SettingField[];
    formResult?: ReactNode | ((size: WorkspaceSize) => ReactNode);
    formless?: boolean;
    guide?: { steps: string[]; tip?: string };
};

const NO_VALUES: Record<string, ToolValue> = {};

const RAIL_ICONS = [
    CropIcon,
    SlidersHorizontalIcon,
    TextFontIcon,
    HighlighterIcon,
    ScissorIcon,
    SquareIcon,
    Layers01Icon,
    MagicWand01Icon,
    DropletIcon,
    FrameIcon,
    StickerIcon,
    Layers02Icon,
];

function stateMain(
    state: ToolState,
    states: ToolStates | undefined,
    main: ReactNode,
    work: WorkProgress,
    reopen: () => void,
) {
    if (!states || state === 'ready') return main;
    if (state === 'empty') {
        if (states.empty) return states.empty;
        if (states.drop) {
            const choose = states.drop.onChoose;
            return (
                <DropZone
                    {...states.drop}
                    onChoose={() =>
                        void Promise.resolve(choose?.()).then((picked) => {
                            if (picked !== false) reopen();
                        })
                    }
                />
            );
        }
        return main;
    }
    if (state === 'work') {
        return <WorkOverlay work={work}>{main}</WorkOverlay>;
    }
    const notice =
        state === 'error' ? (
            <Notice tone="error" {...states.error} />
        ) : state === 'warning' ? (
            <Notice tone="warning" {...states.warning} onDismiss={() => undefined} />
        ) : (
            <Notice
                tone="info"
                title="Shared by a link"
                detail="You’re seeing the saved result. Open a copy to change it; the original stays as it was."
            />
        );
    return <NoticeLayout notice={notice}>{main}</NoticeLayout>;
}

export function ToolWorkspace({
    state: givenState = 'ready',
    states,
    rail,
    railLabel = 'Tools',
    options,
    sheetTitle,
    main,
    status,
    inspector,
    inspectorLabel = 'Details',
    keepInspector = false,
    hints,
    fitPercent = FIT_PERCENT,
    history: historySeeds,
    fields: pageFields,
    formResult,
    formless,
    guide,
    ...taskBar
}: ToolWorkspaceProps) {
    const [ref, size] = useWorkspaceSize<HTMLDivElement>();
    const [inspectorOpen, setInspectorOpen] = useState(false);
    const [closed, setClosed] = useState(false);
    const state: ToolState = closed && (states?.drop || states?.empty) ? 'empty' : givenState;
    const [zoom, setZoom] = useState<Zoom>('fit');
    const [secrets, setSecrets] = useState<Record<string, ToolValue>>({});
    const [panel, setPanel] = useState<'guide' | 'share' | 'line' | 'tour' | null>(null);
    const asked: Record<string, unknown> = useSearch({ strict: false });
    const [apiOpen, setApiOpen] = useState(() => 'api' in asked);
    const [note, setNote] = useState<{ title: string; detail?: string; at: number } | null>(null);
    useEffect(() => {
        if (!note) return;
        const timer = setTimeout(() => setNote(null), 2600);
        return () => clearTimeout(timer);
    }, [note]);
    const tell = (title: string, detail?: string) =>
        setNote((current) => ({ title, detail, at: (current?.at ?? 0) + 1 }));
    const still = useStillPreview();
    const work = useWorkProgress(states?.work, state === 'work' && !still);
    const history = useToolHistory(historySeeds, `${taskBar.title}:${taskBar.file?.name ?? ''}`);
    const recordRef = useRef(() => {});
    useEffect(() => {
        recordRef.current = () => {
            if (states?.work.title) history.record(states.work.title, 'run');
        };
    });
    useEffect(() => {
        if (work.status === 'done') recordRef.current();
    }, [work.status]);
    const phone = size === 'phone';
    const chat = useChatLink();
    const identity = useToolIdentity();
    const [subTool, setSubTool] = useState(0);
    const toolKey = identity?.id ?? taskBar.title;
    const saved = useToolValuesStore((state) => state.tools[toolKey] ?? NO_VALUES);
    const remember = useToolValuesStore((state) => state.set);
    const values = useMemo(() => ({ ...saved, ...secrets }), [saved, secrets]);
    const own = identity ? settingsFor(identity.id, identity.pageType) : undefined;
    const api = identity && state !== 'readonly' ? apiFor(identity.id) : undefined;
    const form = Boolean(own && identity && FORM_PAGE_TYPES.has(identity.pageType));
    const laid = own ? layoutSettings(own, size, Boolean(inspector), subTool, values) : undefined;
    const noSettings = Boolean(
        laid && laid.list.length + laid.views.length + laid.canvas.length === 0,
    );
    const chosenOptions =
        laid &&
        !form &&
        !((phone || chat || (!laid.current && laid.strip.length === 0)) && noSettings) ? (
            <>
                {laid.current ? <StripTitle>{laid.current.name}</StripTitle> : null}
                {laid.strip.map((field) => (
                    <SettingControl
                        key={field.key}
                        field={field}
                        place={phone ? 'form' : 'strip'}
                    />
                ))}
                {laid.canvas.length ? (
                    <CanvasHint>{laid.canvas.map((field) => field.l).join(' · ')}</CanvasHint>
                ) : null}
                {laid.views.length ? (
                    <>
                        {phone || laid.strip.length === 0 ? null : <BarSpacer />}
                        <SettingsNote>View</SettingsNote>
                        {laid.views.map((field) => (
                            <SettingControl
                                key={field.key}
                                field={
                                    field.k !== 'choice' &&
                                    field.k !== 'switch' &&
                                    /zoom|scale/i.test(field.key)
                                        ? { ...field, i: field.i ?? '100%' }
                                        : field
                                }
                                place={phone ? 'form' : 'strip'}
                            />
                        ))}
                    </>
                ) : null}
            </>
        ) : laid ? undefined : (
            options
        );
    const otherTools = laid?.tools && laid.tools.length > 1 ? laid.tools : undefined;
    const chosenInspector = !laid ? (
        inspector
    ) : form ? undefined : laid.rest.length ? (
        <>
            {keepInspector ? inspector : null}
            <InspectorSection
                title={laid.rest.length ? `Settings · ${laid.rest.length}` : 'Settings'}
            >
                {laid.rest.map((field) => (
                    <SettingControl key={field.key} field={field} place="panel" />
                ))}
            </InspectorSection>
            {otherTools ? (
                <InspectorSection title="Other tools" defaultOpen={false}>
                    {otherTools.slice(1, 8).map((tool) => (
                        <KeyValue key={tool.name} label={tool.name}>
                            {tool.f.length} settings
                        </KeyValue>
                    ))}
                </InspectorSection>
            ) : null}
        </>
    ) : otherTools ? (
        <>
            {keepInspector ? inspector : null}
            <InspectorSection title="Tools in this editor">
                {otherTools.map((tool) => (
                    <KeyValue key={tool.name} label={tool.name}>
                        {tool.f.length} settings
                    </KeyValue>
                ))}
            </InspectorSection>
        </>
    ) : (
        inspector
    );
    const chosenRail = laid?.tools
        ? laid.tools.slice(0, 12).map((tool, index) => ({
              label: tool.name,
              icon: RAIL_ICONS[index % RAIL_ICONS.length] ?? SquareIcon,
              active: index === subTool,
              onClick: () => setSubTool(index),
          }))
        : laid
          ? undefined
          : rail;
    const chosenSheetTitle = laid
        ? laid.current
            ? `${laid.current.name} settings`
            : 'Settings'
        : sheetTitle;
    const chosenMain =
        own && form && identity && formless && typeof formResult === 'function'
            ? formResult
            : own && form && identity
              ? (current: WorkspaceSize) => (
                    <ToolForm
                        phone={current === 'phone'}
                        width={current === 'tablet' ? 300 : 360}
                        needed={(laid?.list ?? []).filter((field) =>
                            isNeeded(field, identity.pageType),
                        )}
                        optional={(laid?.list ?? []).filter(
                            (field) => !isNeeded(field, identity.pageType),
                        )}
                        empty={(laid?.list.length ?? 0) === 0}
                        result={
                            identity.pageType === 'biz-doc' ? (
                                <PaperResult
                                    phone={current === 'phone'}
                                    title={own.n.replace(/ (Generator|Maker|Builder)$/, '')}
                                />
                            ) : typeof formResult === 'function' ? (
                                formResult(current)
                            ) : identity.pageType === 'dev-build' ? (
                                (formResult ?? <CodeResult name={own.n} />)
                            ) : (
                                <FormResult phone={current === 'phone'} outputs={own.out} />
                            )
                        }
                    />
                )
              : main;
    const empty = state === 'empty';
    const readOnly = state === 'readonly';
    const busy = empty || (state === 'work' && !work.dismissed);
    const file = empty
        ? undefined
        : chat?.file && taskBar.file
          ? { ...taskBar.file, ...chat.file }
          : taskBar.file;
    const canClose = Boolean(states?.drop || states?.empty);
    const closable = file && {
        ...file,
        onRemove:
            file.onRemove && canClose
                ? () => {
                      file.onRemove?.();
                      setClosed(true);
                      tell('File closed', 'Choose another file to start again');
                  }
                : undefined,
    };
    const shownOptions = empty ? undefined : readOnly && chosenOptions ? (
        <>
            <HugeiconsIcon icon={SlidersHorizontalIcon} size={17} />
            Settings used: as saved · open a copy to change them
        </>
    ) : (
        chosenOptions
    );
    const shownRail = empty || readOnly ? undefined : chosenRail;
    const shownInspector = empty ? undefined : chosenInspector;
    const shownStatus =
        empty || !status ? undefined : state === 'work' && states ? (
            <>
                {status}
                <BarDivider />
                {work.dismissed
                    ? `${states.work.title} · done`
                    : `${states.work.title} · ${work.status === 'running' ? `${work.percent}%` : work.status}`}
            </>
        ) : (
            status
        );
    const showInspector =
        shownInspector && (size === 'desktop' || (size === 'tablet' && inspectorOpen));
    const fields = [
        ...(own ? [...own.f, ...(own.tl ?? []).flatMap((tool) => tool.f)] : []),
        ...(pageFields ?? []),
    ];
    const shownAction = withNotice(
        own?.out?.length
            ? {
                  ...taskBar.mainAction,
                  label: 'Download',
                  items: own.out.map((label) => ({ label })),
              }
            : taskBar.mainAction,
        file?.name ?? taskBar.title,
        tell,
    );
    const save = () => tell('Saved to Library', taskBar.title);
    const editable = historySeeds && !readOnly ? history : undefined;
    const { lineCount, goToLine } = useToolShortcuts({
        frame: ref,
        title: taskBar.title,
        tasks: taskBar.tasks,
        toolId: identity?.id,
        enabled: !panel,
        onDownload: busy ? undefined : shownAction.onClick,
        onSave: readOnly ? undefined : save,
        onGuide: () => setPanel('guide'),
        onGoToLine: () => setPanel('line'),
        onImport:
            readOnly || !states?.drop
                ? undefined
                : (states.drop.onChoose ??
                  (state === 'empty' ? () => setClosed(false) : undefined)),
        onFile: (name) => tell('Opened', name),
        undo: editable
            ? { run: editable.undo, can: editable.canUndo }
            : taskBar.onUndo
              ? { run: taskBar.onUndo, can: Boolean(taskBar.canUndo) }
              : undefined,
        redo: editable
            ? { run: editable.redo, can: editable.canRedo }
            : taskBar.onRedo
              ? { run: taskBar.onRedo, can: Boolean(taskBar.canRedo) }
              : undefined,
        tell,
    });
    return (
        <ToolValuesContext.Provider
            value={{
                fields,
                values,
                hints,
                set: (key, value) => {
                    const field = fields.find((item) => item.key === key) ?? { key, l: key, k: '' };
                    if (isSecretField(field))
                        setSecrets((current) => ({ ...current, [key]: value }));
                    else remember(toolKey, key, value);
                },
            }}
        >
            <ZoomContext.Provider value={{ zoom, setZoom, fit: fitPercent }}>
                <WorkspaceFrame ref={ref}>
                    <ToolTaskBar
                        size={size}
                        inspectorOpen={inspectorOpen}
                        sideShown={Boolean(showInspector)}
                        onToggleInspector={
                            chosenInspector ? () => setInspectorOpen(!inspectorOpen) : undefined
                        }
                        onGuide={() => setPanel('guide')}
                        onApi={api ? () => setApiOpen(!apiOpen) : undefined}
                        apiOpen={apiOpen}
                        onShare={() => setPanel('share')}
                        onSave={save}
                        onSaveTo={(place) =>
                            tell(
                                `Saved to ${place === 'google-drive' ? 'Google Drive' : place === 'onedrive' ? 'OneDrive' : 'Dropbox'}`,
                                taskBar.title,
                            )
                        }
                        {...taskBar}
                        mainAction={shownAction}
                        file={closable}
                        ready={!busy}
                        readOnly={readOnly}
                        history={historySeeds && !readOnly ? history : undefined}
                    />
                    {api && apiOpen ? (
                        <ApiView
                            key={identity?.id}
                            tool={api.tool}
                            endpoints={api.endpoints}
                            first={api.first}
                            phone={phone}
                        />
                    ) : null}
                    {api && apiOpen ? null : (
                        <>
                            {phone && closable && !readOnly ? (
                                <FileChip
                                    {...closable}
                                    onRemove={chat ? undefined : closable.onRemove}
                                    placement="row"
                                />
                            ) : null}
                            <WorkspaceBody>
                                {shownRail && !phone ? (
                                    <ToolRail
                                        label={railLabel}
                                        items={shownRail}
                                        placement="side"
                                    />
                                ) : null}
                                <WorkspaceMain>
                                    {shownOptions && !phone ? (
                                        <OptionsStrip>{shownOptions}</OptionsStrip>
                                    ) : null}
                                    {stateMain(
                                        state,
                                        states,
                                        typeof chosenMain === 'function'
                                            ? chosenMain(size)
                                            : chosenMain,
                                        work,
                                        () => setClosed(false),
                                    )}
                                    {shownStatus ? <StatusBar>{shownStatus}</StatusBar> : null}
                                </WorkspaceMain>
                                {showInspector ? (
                                    <Inspector
                                        label={inspectorLabel}
                                        placement={size === 'tablet' ? 'overlay' : 'docked'}
                                    >
                                        {shownInspector}
                                    </Inspector>
                                ) : null}
                            </WorkspaceBody>
                            {phone && !readOnly && (shownOptions || shownInspector) ? (
                                <SettingsSheet
                                    title={chosenSheetTitle}
                                    options={shownOptions}
                                    details={shownInspector}
                                />
                            ) : null}
                            {chat?.bar && size === 'tablet' ? (
                                <AiBar text={chat.bar} onChat={chat.onBack} />
                            ) : null}
                            {chat?.bar && phone ? <AiBar text={chat.bar} /> : null}
                            {phone && shownRail ? (
                                <ToolRail label={railLabel} items={shownRail} placement="bottom" />
                            ) : null}
                        </>
                    )}
                    <ToolGuideDialog
                        open={panel === 'guide'}
                        onClose={() => setPanel(null)}
                        onTour={() => setPanel('tour')}
                        phone={phone}
                        title={taskBar.title}
                        tip={guide?.tip}
                        steps={
                            guide?.steps ?? [
                                states?.drop?.title ?? 'Add what you want to work on',
                                laid?.list.length
                                    ? `Set ${laid.list
                                          .slice(0, 3)
                                          .map((field) => field.l)
                                          .join(', ')}`
                                    : 'Pick the settings in the bar above the result',
                                `${taskBar.mainAction.label} the result`,
                            ]
                        }
                        settings={(own?.f ?? []).map((field) => field.l).filter(Boolean)}
                    />
                    {panel === 'tour' ? (
                        <ToolTour
                            root={ref}
                            phone={phone}
                            onClose={() => setPanel(null)}
                            steps={[
                                {
                                    slot: 'options-strip',
                                    title: 'Settings',
                                    text: 'Change how the tool works here. The result updates as soon as you change one.',
                                },
                                {
                                    slot: 'workspace-main',
                                    title: 'Your work',
                                    text: 'Add what you want to work on here. The result appears here too.',
                                },
                                {
                                    slot: 'inspector',
                                    title: 'Details',
                                    text: 'More settings and facts about the result sit in this panel.',
                                },
                                {
                                    button: 'History',
                                    title: 'History',
                                    text: 'Every change is kept. Undo, Redo and History take you back to any version.',
                                },
                                {
                                    button: 'Save',
                                    title: 'Save',
                                    text: 'Keeps this in your Library so you can open it again later.',
                                },
                                {
                                    button: 'Share',
                                    title: 'Share',
                                    text: 'Makes a link, an email or a prompt for an AI.',
                                },
                                {
                                    button: taskBar.mainAction.label,
                                    title: taskBar.mainAction.label,
                                    text: phone
                                        ? 'Gets the result as a file.'
                                        : 'Gets the result. The arrow next to it has the other formats.',
                                },
                                {
                                    button: 'Guide',
                                    title: 'Guide',
                                    text: 'Opens this guide again. Press ? to see every keyboard shortcut.',
                                },
                            ]}
                        />
                    ) : null}
                    <GoToLineDialog
                        open={panel === 'line'}
                        lines={lineCount}
                        onClose={() => setPanel(null)}
                        onGo={goToLine}
                    />
                    <ToolShareDialog
                        open={panel === 'share'}
                        onClose={() => setPanel(null)}
                        phone={phone}
                        title={taskBar.title}
                    />
                    {note ? (
                        <ToolNotice
                            key={note.at}
                            title={note.title}
                            detail={note.detail}
                            phone={phone}
                            onDismiss={() => setNote(null)}
                        />
                    ) : null}
                </WorkspaceFrame>
            </ZoomContext.Provider>
        </ToolValuesContext.Provider>
    );
}

function withNotice(
    action: ToolWorkspaceProps['mainAction'],
    name: string,
    tell: (title: string, detail?: string) => void,
): ToolWorkspaceProps['mainAction'] {
    return {
        ...action,
        onClick: action.onClick ?? (() => tell(`${action.label} ready`, name)),
        items: action.items.map((item) => ({
            ...item,
            onSelect:
                item.onSelect ?? (() => tell(`${action.label} ready`, `${name} · ${item.label}`)),
        })),
    };
}
