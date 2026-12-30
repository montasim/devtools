import { useStillPreview } from '@/hooks/use-still-preview';
import { useHydrated } from '@/hooks/use-hydrated';
import { useTypedSecrets } from '@/hooks/use-typed-secrets';
import { useOpening } from '@/hooks/use-opening';
import { useSearch } from '@tanstack/react-router';
import { createPortal } from 'react-dom';
import { useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';

import { ToolGuideDialog } from '@/components/shell/tool-guide-dialog';
import { ToolTour } from '@/components/shell/tool-tour';
import { ToolNotice } from '@/components/shell/tool-notice';
import { ToolShareDialog } from '@/components/shell/tool-share-dialog';
import { GoToLineDialog } from '@/components/shell/go-to-line-dialog';
import { pickFile, useToolShortcuts } from '@/hooks/use-tool-shortcuts';
import { ToolTaskBar } from '@/components/shell/tool-task-bar';
import { AiBar } from '@/components/ui/ai-dock';
import { useChatLink } from '@/hooks/use-chat-link';
import { useDroppedFiles } from '@/hooks/use-dropped-files';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { ApiView } from '@/components/ui/api-view';
import { apiFor } from '@/lib/api-docs';
import { isNeeded } from '@/lib/field-rules';
import { ToolValuesContext, type ToolValue } from '@/hooks/use-tool-values';
import { useValueSteps } from '@/hooks/use-value-steps';
import { FIT_PERCENT, ZoomContext, type Zoom } from '@/hooks/use-zoom';
import {
    FORM_PAGE_TYPES,
    PANEL_PAGE_TYPES,
    isSecretField,
    layoutSettings,
    overflowsToolbar,
    settingsFor,
    fieldNames,
    fieldShown,
    valueText,
    type SettingField,
} from '@/lib/tool-settings';
import { OWN_WORDS } from '@/lib/tool-history';
import {
    CanvasHint,
    CodeResult,
    FormResult,
    SettingControl,
    SettingFields,
    SettingsNote,
    ToolForm,
} from '@/components/ui/tool-settings';
import { Linger } from '@/components/ui/linger';
import { DropZone, Notice, NoticeLayout } from '@/components/ui/state';
import { ModelConsentDialog, type ModelDownload } from '@/components/ui/model-consent-dialog';
import { missingModels, type ModelNeed } from '@/lib/model-consent';
import { onModelsChanged } from '@/lib/model-storage';
import { WorkOverlay, type LiveRun } from '@/components/ui/work-card';
import {
    BarSpacer,
    FileChip,
    Inspector,
    InspectorSection,
    InspectorSettings,
    KeyValue,
    OptionsStrip,
    SettingsSheet,
    StatusBar,
    StripTitle,
    ToolRail,
    WorkspaceBody,
    WorkNote,
    WorkspaceFrame,
    WorkspaceMain,
    WorkspaceStack,
} from '@/components/ui/workspace';
import { useToolPageScrollHost } from '@/components/ui/about-section';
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
import { useWorkProgress, type WorkPlan, type WorkProgress } from '@/hooks/use-work-progress';
import { useWorkspaceSize, type WorkspaceSize } from '@/hooks/use-workspace-size';
import { libraryItemFor } from '@/lib/library-item';
import { downloadChoices } from '@/lib/download-choices';
import { chosenLabel, pickFolder } from '@/lib/file-paths';
import { sizeText } from '@/lib/files-browse';
import { fingerprintOf, type ToolRun } from '@/hooks/use-tool-run';
import { sharedText } from '@/lib/share-secrets';
import { canUseDrive } from '@/lib/google-drive';
import { downloadShownResult, kindFor } from '@/lib/shown-result';
import { missingFormats } from '@/lib/download-formats';
import { shortcutKeys, useAppShortcut } from '@/hooks/use-app-shortcut';
import { useChosenFiles } from '@/stores/chosen-files';
import { useShellStore } from '@/stores/shell';
import { useLibraryStore } from '@/stores/library';
import { sentenceOf } from '@/hooks/use-tool-run';
import { useToolValuesStore } from '@/stores/tool-values';
import { formatDuration } from '@/lib/work-format';
import { setResultActions } from '@/lib/result-actions';
import { chimeWhenHidden } from '@/lib/chime';
import { noticeTime } from '@/lib/notice-time';
import { useLeaveGuard } from '@/hooks/use-leave-guard';
import { t } from '@/lib/language';

export type ToolState = 'ready' | 'empty' | 'work' | 'error' | 'warning' | 'readonly';

type Message = {
    title: string;
    detail: string;
    action?: string;
    onAction?: () => void;
    tone?: 'info' | 'error';
};

export type ToolStates = {
    drop?: ComponentProps<typeof DropZone>;
    empty?: ReactNode;
    work: WorkPlan;
    error: Message;
    warning: Message;
};

type ToolWorkspaceProps = Omit<
    ComponentProps<typeof ToolTaskBar>,
    'size' | 'ready' | 'readOnly' | 'history'
> & {
    state?: ToolState;
    states?: ToolStates;
    rail?: ComponentProps<typeof ToolRail>['items'];
    railLabel?: string;
    options?: ReactNode;
    sheetTitle?: string;
    opened?: object;
    main: ReactNode | ((size: WorkspaceSize) => ReactNode);
    status?: ReactNode;
    statusSplit?: boolean;
    inspector?: ReactNode | ((size: WorkspaceSize) => ReactNode);
    inspectorLabel?: string;
    keepInspector?: boolean;
    settingsFirst?: boolean;
    needed?: ReactNode;
    marking?: boolean;
    busyWith?: string;
    takesCode?: boolean;
    hints?: Record<string, string>;
    fitPercent?: number;
    fields?: SettingField[];
    formResult?: ReactNode | ((size: WorkspaceSize) => ReactNode);
    formless?: boolean;
    settingsRight?: boolean;
    optionsRight?: boolean;
    guide?: { steps: string[]; tip?: string };
    run?: ToolRun;
    fullRun?: ToolRun;
    hiddenSecrets?: string;
    idle?: boolean;
    secrets?: Record<string, ToolValue>;
    onSecret?: (key: string, value: ToolValue) => void;
    exactFormats?: boolean;
};

const NO_VALUES: Record<string, ToolValue> = {};
const NO_FILES: File[] = [];
type Picked = { name: string; detail: string; files?: File[] };
const RECENT_SETTLE_MS = 1500;
const PANEL_TOOL_IDS = new Set(['mime-type-lookup']);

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
    live?: LiveRun,
    held?: Message,
    aside = false,
) {
    if (!states)
        return (
            <WorkOverlay work={work} active={false} live={live} aside={aside}>
                {main}
            </WorkOverlay>
        );
    if (state === 'empty') {
        if (states.empty) return states.empty;
        if (states.drop) {
            const choose = states.drop.onChoose;
            const folder = states.drop.onFolder;
            return (
                <DropZone
                    {...states.drop}
                    onChoose={() =>
                        void Promise.resolve(choose?.()).then((picked) => {
                            if (picked !== false) reopen();
                        })
                    }
                    onFolder={() =>
                        void Promise.resolve(folder?.()).then((picked) => {
                            if (picked !== false) reopen();
                        })
                    }
                />
            );
        }
        return main;
    }
    const notice =
        state === 'error' ? (
            <Notice {...states.error} tone={states.error.tone ?? 'error'} />
        ) : state === 'warning' ? (
            <Notice tone="warning" {...states.warning} onDismiss={() => undefined} />
        ) : state === 'readonly' ? (
            <Notice
                tone="info"
                title="Shared by a link"
                detail="You’re seeing the saved result. Open a copy to change it; the original stays as it was."
            />
        ) : held ? (
            <Notice tone="info" {...held} />
        ) : null;
    return (
        <NoticeLayout notice={notice}>
            <WorkOverlay work={work} active={state === 'work'} live={live} aside={aside}>
                {main}
            </WorkOverlay>
        </NoticeLayout>
    );
}

export function ToolWorkspace({
    state: givenState = 'ready',
    states,
    rail,
    railLabel = 'Tools',
    options,
    sheetTitle,
    opened,
    main,
    status,
    statusSplit = false,
    inspector,
    inspectorLabel,
    keepInspector = false,
    settingsFirst = false,
    needed,
    marking = false,
    busyWith,
    takesCode = false,
    exactFormats = false,
    hints,
    fitPercent = FIT_PERCENT,
    fields: pageFields,
    formResult,
    formless,
    settingsRight = false,
    optionsRight = false,
    guide,
    run,
    fullRun,
    hiddenSecrets,
    idle,
    secrets: givenSecrets,
    onSecret,
    ...taskBar
}: ToolWorkspaceProps) {
    const identity = useToolIdentity();
    const [ref, size, measured] = useWorkspaceSize<HTMLDivElement>();
    const taskBarHost = useToolPageScrollHost();
    const hydrated = useHydrated();
    const opening = useOpening(hydrated);
    const [panelMoved, setPanelMoved] = useState(false);
    const [closed, setClosed] = useState(false);
    const [picked, setPicked] = useState<Picked | null>(null);
    const toolKey = identity?.id ?? taskBar.title;
    const chosenFiles = useChosenFiles((store) => store.files[toolKey] ?? NO_FILES);
    const state: ToolState =
        closed && !chosenFiles.length && !takesCode && (states?.drop || states?.empty)
            ? 'empty'
            : givenState;
    const [zoom, setZoom] = useState<Zoom>('fit');
    const [ownSecrets, setSecrets] = useTypedSecrets(identity?.id ?? '');
    const secrets = givenSecrets ?? ownSecrets;
    const [panel, setPanel] = useState<'guide' | 'share' | 'drive' | 'line' | 'tour' | null>(null);
    const [declined, setDeclined] = useState<string>();
    const [fetching, setFetching] = useState<ModelNeed[]>();
    const fetchDone = Boolean(fetching) && (run?.status === 'ready' || run?.status === 'empty');
    if (fetchDone) setFetching(undefined);
    useEffect(() => {
        if (!fetching) return;
        let live = true;
        const stop = onModelsChanged(
            () =>
                void missingModels(fetching, []).then((missing) => {
                    if (live && !missing.length) setFetching(undefined);
                }),
            false,
        );
        return () => {
            live = false;
            stop();
        };
    }, [fetching]);
    const fetched = run?.progress;
    const fetchProgress: ModelDownload | undefined =
        !fetching || !run || fetchDone
            ? undefined
            : run.status === 'error' && run.error && !run.error.consent
              ? { done: 0, total: 0, failed: `${run.error.title}. ${run.error.detail}` }
              : {
                    done: fetched?.done ?? 0,
                    total: fetched?.total ?? 0,
                    ...(fetched && fetched.total > 0 && fetched.done >= fetched.total
                        ? { stage: run.stage ?? 'Getting it ready' }
                        : !fetched && run.stage
                          ? { stage: run.stage }
                          : {}),
                };
    const consent = run?.error?.consent;
    const consentKey = consent?.needs.map((need) => need.id).join(' ');
    const asked: Record<string, unknown> = useSearch({ strict: false });
    const [apiOpen, setApiOpen] = useState(() => 'api' in asked);
    const [note, setNote] = useState<{
        title: string;
        detail?: string;
        failed?: boolean;
        at: number;
    } | null>(null);
    useEffect(() => {
        if (!note) return;
        const timer = setTimeout(() => setNote(null), noticeTime(note.failed));
        return () => clearTimeout(timer);
    }, [note]);
    const tell = (title: string, detail?: string, failed?: boolean) =>
        setNote((current) => ({ title, detail, failed, at: (current?.at ?? 0) + 1 }));
    const still = useStillPreview();
    const [making, setMaking] = useState(false);
    const busyTitle = making ? 'Preparing the download' : busyWith;
    const live: LiveRun | undefined =
        run?.tool && run.status === 'work'
            ? {
                  title: states?.work.title ?? 'Working',
                  stage: run.stage,
                  progress: run.progress,
              }
            : busyTitle
              ? { title: busyTitle }
              : undefined;
    const work = useWorkProgress(states?.work, state === 'work' && !still && !live);
    useEffect(() => {
        if (work.status === 'done') chimeWhenHidden();
    }, [work.status]);
    const working = useRef(false);
    useEffect(() => {
        if (run?.status === 'work') working.current = true;
        else if (working.current) {
            working.current = false;
            if (run?.status === 'ready') chimeWhenHidden();
        }
    }, [run?.status]);
    const phone = size === 'phone';
    const chat = useChatLink();
    const resolvedInspector = typeof inspector === 'function' ? inspector(size) : inspector;
    const [subTool, setSubTool] = useState(0);
    const panelHidden = useShellStore((store) => store.hiddenPanels.includes(toolKey));
    const hidePanel = useShellStore((store) => store.togglePanel);
    const saved = useToolValuesStore((state) => state.tools[toolKey] ?? NO_VALUES);
    const remember = useToolValuesStore((state) => state.set);
    const values: Record<string, ToolValue> = useMemo(
        () => ({ ...saved, ...secrets, __filesAdded: Boolean(picked || chosenFiles.length) }),
        [saved, secrets, picked, chosenFiles],
    );
    const own = identity ? settingsFor(identity.id, identity.pageType) : undefined;
    const api = identity && state !== 'readonly' ? apiFor(identity.id) : undefined;
    const form = Boolean(
        own && identity && FORM_PAGE_TYPES.has(identity.pageType) && run?.tool?.input !== 'text',
    );
    const panelType =
        PANEL_PAGE_TYPES.has(identity?.pageType ?? '') || PANEL_TOOL_IDS.has(identity?.id ?? '');
    const sided =
        !phone &&
        (optionsRight ||
            inspectorLabel !== undefined ||
            Boolean(own && !form && overflowsToolbar(own, size)));
    const moved = sided && !panelType;
    const laid = own
        ? layoutSettings(own, size, Boolean(inspector), subTool, values, sided || panelType)
        : undefined;
    const noSettings = Boolean(
        laid && laid.list.length + laid.views.length + laid.canvas.length === 0,
    );
    const chosenOptions =
        laid &&
        !form &&
        !((phone || chat || (!laid.current && laid.strip.length === 0)) && noSettings) &&
        (phone ||
            Boolean(laid.current) ||
            laid.strip.length + laid.canvas.length + laid.views.length > 0) ? (
            <>
                {laid.current ? <StripTitle>{laid.current.name}</StripTitle> : null}
                {phone ? (
                    <SettingFields fields={laid.strip} place="form" />
                ) : (
                    laid.strip.map((field) => (
                        <SettingControl key={field.key} field={field} place="strip" />
                    ))
                )}
                {laid.canvas.length ? (
                    <CanvasHint>{laid.canvas.map((field) => field.l).join(' · ')}</CanvasHint>
                ) : null}
                {laid.views.length ? (
                    <>
                        {phone || laid.strip.length === 0 ? null : <BarSpacer />}
                        {laid.views[0].l === 'View' ? null : (
                            <SettingsNote>{t('View')}</SettingsNote>
                        )}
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
        ) : moved && laid?.rest.length ? undefined : (
            options
        );
    const otherTools = laid?.tools && laid.tools.length > 1 ? laid.tools : undefined;
    const chosenInspector = !laid ? (
        resolvedInspector
    ) : form ? undefined : laid.rest.length && !(moved && givenState === 'readonly') ? (
        <>
            {keepInspector && !settingsFirst && !moved ? resolvedInspector : null}
            <InspectorSettings>
                {phone ? null : needed}
                <SettingFields fields={laid.rest} />
            </InspectorSettings>
            {moved || (keepInspector && settingsFirst) ? resolvedInspector : null}
            {otherTools ? (
                <InspectorSection title="Other tools" defaultOpen={false}>
                    {otherTools.slice(1, 8).map((tool) => (
                        <KeyValue key={tool.name} label={tool.name}>
                            {tool.f.length} {t('settings')}
                        </KeyValue>
                    ))}
                </InspectorSection>
            ) : null}
        </>
    ) : otherTools ? (
        <>
            {keepInspector ? resolvedInspector : null}
            <InspectorSection title="Tools in this editor">
                {otherTools.map((tool) => (
                    <KeyValue key={tool.name} label={tool.name}>
                        {tool.f.length} {t('settings')}
                    </KeyValue>
                ))}
            </InspectorSection>
        </>
    ) : needed && !phone ? (
        <>
            <InspectorSettings>{needed}</InspectorSettings>
            {resolvedInspector}
        </>
    ) : (
        resolvedInspector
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
                        fields={laid?.list ?? []}
                        settingsRight={settingsRight}
                        result={
                            typeof formResult === 'function' ? (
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
    const waiting = Boolean(
        own?.f.some(
            (field) =>
                isNeeded(field, identity?.pageType ?? '', own.f, values) &&
                fieldShown(field, own.f, values) &&
                valueText(values[field.key] ?? field.i).trim() === '',
        ),
    );
    const busy =
        empty ||
        idle ||
        (waiting && !readOnly && run?.status !== 'ready') ||
        run?.status === 'empty' ||
        (state === 'work' && !work.dismissed);
    const open = (chosen: File[]) => {
        const name = chosenLabel(chosen);
        const bytes = chosen.reduce((sum, one) => sum + one.size, 0);
        useChosenFiles.getState().choose(toolKey, chosen);
        setPicked({ name, detail: sizeText(bytes / 1e6), files: chosen });
        setClosed(false);
        tell(
            t('Opened {{a}}', { a: name }),
            useChosenFiles.getState().readers[toolKey]
                ? sizeText(bytes / 1e6)
                : 'The result still shows the sample for now',
        );
    };
    const openRef = useRef(open);
    useEffect(() => {
        openRef.current = open;
    });
    const handedNow = useChosenFiles((store) => store.handed);
    useEffect(() => {
        const timer = setTimeout(() => {
            const handed = useChosenFiles.getState().take(toolKey);
            if (handed?.length) openRef.current(handed);
        });
        return () => clearTimeout(timer);
    }, [toolKey, handedNow]);
    const multiple =
        (states?.drop && 'multiple' in states.drop ? states.drop.multiple : undefined) ??
        MULTIPLE.has(identity?.pageType ?? '');
    const dropZone = states?.drop && states.drop.kind !== 'permission' ? states.drop : undefined;
    const statesWithImport: ToolStates | undefined =
        dropZone && states
            ? {
                  ...states,
                  drop: {
                      ...dropZone,
                      onChoose: dropZone.onChoose ?? pick,
                      onUrl:
                          dropZone.onUrl ??
                          ((file: File) => {
                              if (dropZone.onFiles) dropZone.onFiles([file]);
                              else open([file]);
                              setClosed(false);
                          }),
                      ...(dropZone.folder && !dropZone.onFolder ? { onFolder: pickDir } : {}),
                  },
              }
            : states;
    const answered: ToolStates | undefined =
        state === 'error' && statesWithImport
            ? {
                  ...statesWithImport,
                  error: {
                      ...(dropZone &&
                      (picked || chosenFiles.length) &&
                      !waiting &&
                      !statesWithImport.error.action
                          ? {
                                action: 'Choose another',
                                onAction: () => void (dropZone.onChoose ?? pick)(),
                            }
                          : {}),
                      ...statesWithImport.error,
                      ...(waiting && run?.status === 'error' ? { tone: 'info' as const } : {}),
                  },
              }
            : statesWithImport;
    useDroppedFiles(
        (empty || state === 'error') && !readOnly && Boolean(dropZone) && !states?.empty,
        (files) => {
            (dropZone?.onFiles ?? open)(multiple ? files : files.slice(0, 1));
            setClosed(false);
        },
    );
    function pick() {
        return new Promise<boolean>((resolve) =>
            pickFile((chosen) => {
                open(chosen);
                resolve(true);
            }, multiple),
        );
    }
    function pickDir() {
        return new Promise<boolean>((resolve) =>
            pickFolder((chosen) => {
                open(chosen);
                resolve(true);
            }),
        );
    }
    const shownFile = empty
        ? undefined
        : chat?.file && taskBar.file
          ? { ...taskBar.file, ...chat.file }
          : taskBar.file;
    const replaced = picked?.files && chosenFiles.length && picked.files !== chosenFiles;
    const file =
        shownFile && picked && !replaced
            ? { ...shownFile, name: picked.name, detail: picked.detail }
            : shownFile;
    const canClose = Boolean(!states || states.drop || states.empty);
    const closable = file && {
        ...file,
        onRemove:
            file.onRemove && canClose
                ? () => {
                      file.onRemove?.();
                      useChosenFiles.getState().choose(toolKey, []);
                      setPicked(null);
                      setClosed(true);
                      tell('File closed', 'Choose another file to start again');
                  }
                : undefined,
    };
    const shownOptions = empty ? undefined : readOnly &&
      (chosenOptions || (laid && !form && !noSettings)) ? (
        <SettingsNote icon={SlidersHorizontalIcon}>
            {t('Settings used: as saved · open a copy to change them')}
        </SettingsNote>
    ) : (
        chosenOptions
    );
    const shownRail = empty || readOnly ? undefined : chosenRail;
    const neededFirst =
        needed && !phone ? <InspectorSettings>{needed}</InspectorSettings> : undefined;
    const shownInspector = empty ? neededFirst : chosenInspector;
    const formInspector =
        !empty && !phone && settingsRight && form ? (
            <InspectorSettings>
                <SettingFields fields={laid?.list ?? []} />
            </InspectorSettings>
        ) : undefined;
    const inspectorContent = formInspector ?? shownInspector;
    const hasPanelSettings = Boolean(
        (sided && shownOptions) || (formInspector ? laid?.list.length : laid?.rest.length),
    );
    const panelInspector =
        sided && shownOptions ? (
            <>
                <InspectorSettings>{shownOptions}</InspectorSettings>
                {inspectorContent}
            </>
        ) : (
            inspectorContent
        );
    const shownStatus =
        empty || !status ? undefined : live ? (
            <>
                {status}
                <WorkNote>{live.stage ?? t(live.title)}</WorkNote>
            </>
        ) : state === 'work' && states ? (
            <>
                {status}
                <WorkNote>
                    {work.dismissed
                        ? work.status === 'done'
                            ? t('{{a}} · done in {{b}}', {
                                  a: states.work.title,
                                  b: formatDuration(work.total),
                              })
                            : t('{{a}} · cancelled', { a: states.work.title })
                        : `${states.work.title} · ${work.status === 'running' ? `${work.percent}%` : work.status}`}
                </WorkNote>
            </>
        ) : (
            status
        );
    const panelOpen = !panelHidden;
    const togglePanel = () => {
        setPanelMoved(true);
        hidePanel(toolKey);
    };
    useAppShortcut('Show or hide the side panel', togglePanel, {
        enabled: Boolean(panelInspector) && size !== 'phone',
    });
    const panelKeys = shortcutKeys('Show or hide the side panel')[0]?.join(' ');
    const showInspector = panelInspector && size !== 'phone';
    const [hadPanel] = useState(Boolean(panelInspector));
    const fields = [
        ...(own ? [...own.f, ...(own.tl ?? []).flatMap((tool) => tool.f)] : []),
        ...(pageFields ?? []),
    ];
    const pageDownloads = taskBar.mainAction.items;
    const choices = pageDownloads.some((item) => item.onSelect || item.waiting)
        ? []
        : downloadChoices(own?.out ?? []);
    const pageAction = choices.length
        ? {
              ...taskBar.mainAction,
              label: 'Download',
              items: choices.map((choice) => ({
                  label: choice.label,
                  onSelect: taskBar.mainAction.items.find(
                      (item) => item.label === choice.label || item.label === choice.raw,
                  )?.onSelect,
              })),
          }
        : taskBar.mainAction;
    const fileName = file?.name ?? taskBar.title;
    const downloadItems: ToolWorkspaceProps['mainAction']['items'] = [
        ...pageAction.items,
        ...(exactFormats ? [] : missingFormats(pageAction.items.map((item) => item.label))).map(
            (label) => ({ label }),
        ),
    ];
    const shownAction = withNotice(
        { ...pageAction, items: downloadItems },
        fileName,
        tell,
        setMaking,
    );
    const shareFiles = downloadItems
        .filter((item) => !item.waiting)
        .map(({ label, onSelect }) => ({
            label,
            onSelect: onSelect ?? (() => downloadShownResult(fileName, label)),
        }));
    const ranInput = run?.status === 'ready' && !readOnly ? run.input : undefined;
    const ranOptions = run?.options;
    const runPrint = useMemo(
        () => (ranInput === undefined ? '' : fingerprintOf([ranInput, ranOptions])),
        [ranInput, ranOptions],
    );
    const [savedPrint, setSavedPrint] = useState('');
    useLeaveGuard(Boolean(runPrint) && runPrint !== savedPrint);
    const save = () => {
        if (run?.tool?.effects === 'secret' && run.status !== 'ready')
            return tell('Nothing to save', taskBar.title);
        setSavedPrint(runPrint);
        useLibraryStore.getState().save(
            libraryItemFor(
                taskBar.title,
                file?.name,
                saved,
                new Date(),
                run?.tool && run.status === 'ready' && run.tool.effects !== 'secret'
                    ? {
                          toolId: run.tool.id,
                          lines: run.tool.emailText(run.result).split('\n'),
                          keep: run.tool.input === 'files',
                      }
                    : run?.tool?.effects !== 'secret'
                      ? identity
                          ? { toolId: identity.id }
                          : undefined
                      : run.status === 'ready' && run.tool.input === 'text' && run.tool.shareText
                        ? { lines: sharedText(run.tool, run.result, false, true).split('\n') }
                        : undefined,
                identity ? { ...OWN_WORDS[identity.id], ...fieldNames(identity.id) } : undefined,
            ),
        );
        tell('Saved to Library', taskBar.title);
    };
    const recentItem = () =>
        run?.tool && run.status === 'ready' && run.tool.effects !== 'secret'
            ? libraryItemFor(taskBar.title, file?.name, saved, new Date(), {
                  toolId: run.tool.id,
                  lines: run.tool.emailText(run.result).split('\n'),
                  keep: run.tool.input === 'files',
              })
            : undefined;
    const latestRecent = useRef(recentItem);
    useEffect(() => {
        latestRecent.current = recentItem;
    });
    useEffect(() => {
        if (!runPrint) return;
        const timer = window.setTimeout(() => {
            const item = latestRecent.current();
            if (item) useLibraryStore.getState().remember(item);
        }, RECENT_SETTLE_MS);
        return () => window.clearTimeout(timer);
    }, [runPrint]);
    useEffect(() => {
        setResultActions({
            toolId: identity?.id,
            title: taskBar.title,
            formats: busy ? [] : shownAction.items,
            save: readOnly ? undefined : save,
            share: readOnly ? undefined : () => setPanel('share'),
            secret: run?.tool?.effects === 'secret',
            ...(run?.tool && run.status === 'ready'
                ? { text: run.tool.emailText(run.result) }
                : {}),
        });
    });
    useEffect(() => () => setResultActions(undefined), []);
    const steps = useValueSteps(toolKey, fields);
    const { canUndo, canRedo, onUndo, onRedo } = taskBar.onUndo ? taskBar : steps;
    const { lineCount, goToLine } = useToolShortcuts({
        frame: ref,
        title: taskBar.title,
        tasks: taskBar.tasks,
        toolId: identity?.id,
        enabled: !panel,
        ready: !busy,
        onDownload: busy ? undefined : shownAction.onClick,
        onSave: readOnly ? undefined : save,
        onGuide: () => setPanel('guide'),
        onGoToLine: () => setPanel('line'),
        onImport:
            readOnly || !states?.drop
                ? undefined
                : (states.drop.onChoose ??
                  (states.drop.kind === 'permission'
                      ? state === 'empty'
                          ? () => setClosed(false)
                          : undefined
                      : () => void pick())),
        onFile: open,
        undo: readOnly ? undefined : { run: () => onUndo?.(), can: Boolean(canUndo) },
        redo: readOnly ? undefined : { run: () => onRedo?.(), can: Boolean(canRedo) },
        tell,
    });
    const taskBarNode = (
        <ToolTaskBar
            size={size}
            sideShown={Boolean(showInspector && panelOpen)}
            onApi={api ? () => setApiOpen(!apiOpen) : undefined}
            apiOpen={apiOpen}
            onShare={() => setPanel('share')}
            onSave={save}
            onSaveToDrive={canUseDrive ? () => setPanel('drive') : undefined}
            {...taskBar}
            mainAction={shownAction}
            file={closable}
            ready={!busy && state !== 'error'}
            readOnly={readOnly}
            history={taskBar.onUndo || readOnly ? undefined : steps.history}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={onUndo}
            onRedo={onRedo}
            external={Boolean(taskBarHost)}
        />
    );
    return (
        <ToolValuesContext.Provider
            value={{
                fields,
                values,
                hints,
                set: (key, value) => {
                    const field = fields.find((item) => item.key === key) ?? { key, l: key, k: '' };
                    if (isSecretField(field) && onSecret) onSecret(key, value);
                    else if (isSecretField(field))
                        setSecrets((current) => ({ ...current, [key]: value }));
                    else remember(toolKey, key, value);
                },
            }}
        >
            <ZoomContext.Provider value={{ zoom, setZoom, fit: fitPercent }}>
                <WorkspaceFrame ref={ref} measured={measured} restoring={!hydrated || opening}>
                    {taskBarHost ? null : taskBarNode}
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
                            {size !== 'desktop' && closable && !readOnly ? (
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
                                <WorkspaceStack>
                                    {shownOptions && !phone && !sided ? (
                                        <OptionsStrip>{shownOptions}</OptionsStrip>
                                    ) : null}
                                    <WorkspaceBody>
                                        <WorkspaceMain>
                                            {stateMain(
                                                state,
                                                answered,
                                                typeof chosenMain === 'function'
                                                    ? chosenMain(size)
                                                    : chosenMain,
                                                work,
                                                () => setClosed(false),
                                                live,
                                                run?.pending && run.runNow
                                                    ? {
                                                          title: 'Results wait for Run',
                                                          detail: phone
                                                              ? 'Press Run to update them.'
                                                              : 'Press Run or ⌘↵ to update them.',
                                                          action: 'Run',
                                                          onAction: run.runNow,
                                                      }
                                                    : undefined,
                                                marking || run?.tool?.input !== 'files',
                                            )}
                                            {shownStatus ? (
                                                <StatusBar split={statusSplit && size !== 'phone'}>
                                                    {shownStatus}
                                                </StatusBar>
                                            ) : null}
                                        </WorkspaceMain>
                                        {showInspector ? (
                                            <Inspector
                                                label={
                                                    hasPanelSettings
                                                        ? 'Settings'
                                                        : (inspectorLabel ?? 'Details')
                                                }
                                                shown={panelOpen}
                                                animate={panelMoved || !hadPanel}
                                                onToggle={togglePanel}
                                                toggleKeys={panelKeys}
                                            >
                                                {panelInspector}
                                            </Inspector>
                                        ) : null}
                                    </WorkspaceBody>
                                </WorkspaceStack>
                            </WorkspaceBody>
                            {phone && !readOnly && (shownOptions || shownInspector) ? (
                                <SettingsSheet
                                    title={chosenSheetTitle}
                                    picked={opened}
                                    options={
                                        needed ? (
                                            <>
                                                {needed}
                                                {shownOptions}
                                            </>
                                        ) : (
                                            shownOptions
                                        )
                                    }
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
                    {fetching && fetchProgress ? (
                        <ModelConsentDialog
                            needs={fetching}
                            progress={fetchProgress}
                            onHide={() => setFetching(undefined)}
                            onDownload={() => run?.retry()}
                            onClose={() => setFetching(undefined)}
                        />
                    ) : consent && run && consentKey !== declined ? (
                        <ModelConsentDialog
                            needs={consent.needs}
                            fallback={consent.fallback?.label}
                            onDownload={() => {
                                setFetching(consent.needs);
                                run.error?.action?.run();
                                run.retry();
                            }}
                            onFallback={() => {
                                const values = consent.fallback?.values ?? {};
                                const store = useToolValuesStore.getState();
                                for (const [key, value] of Object.entries(values))
                                    store.set(run.tool?.id ?? toolKey, key, value);
                            }}
                            onClose={() => setDeclined(consentKey)}
                        />
                    ) : null}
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
                                    : sided
                                      ? 'Fill in the settings in the side panel'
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
                                    title: 'Side panel',
                                    text: 'Settings and facts about the result sit in this panel.',
                                },
                                {
                                    button: 'History',
                                    title: 'History',
                                    text: 'Your changes are kept while this tool is open. Undo, Redo and History take you back to any of them.',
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
                                    text: 'Opens a menu with every format you can download.',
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
                        run={run}
                        fullRun={fullRun}
                        hiddenSecrets={hiddenSecrets}
                        files={shareFiles}
                    />
                    <ToolShareDialog
                        saving
                        open={panel === 'drive'}
                        onClose={() => setPanel(null)}
                        phone={phone}
                        title={taskBar.title}
                        run={run}
                        fullRun={fullRun}
                        hiddenSecrets={hiddenSecrets}
                        files={shareFiles}
                    />
                    <Linger>
                        {note ? (
                            <ToolNotice
                                key={note.at}
                                title={note.title}
                                detail={note.detail}
                                failed={note.failed}
                                phone={phone}
                                onDismiss={() => setNote(null)}
                            />
                        ) : null}
                    </Linger>
                </WorkspaceFrame>
                {taskBarHost ? createPortal(taskBarNode, taskBarHost) : null}
            </ZoomContext.Provider>
        </ToolValuesContext.Provider>
    );
}

const MULTIPLE = new Set(['img-batch', 'files-browse']);

function withNotice(
    action: ToolWorkspaceProps['mainAction'],
    name: string,
    tell: (title: string, detail?: string, failed?: boolean) => void,
    onMaking: (making: boolean) => void,
): ToolWorkspaceProps['mainAction'] {
    const during = <Made,>(made: Promise<Made>) => {
        onMaking(true);
        return made.finally(() => onMaking(false));
    };
    const fallback = (label: string, detail: string) => () =>
        void during(downloadShownResult(name, label)).then((done) =>
            done
                ? kindFor(label) === 'print'
                    ? undefined
                    : tell(`${action.label === 'Export' ? 'Exported' : 'Downloaded'}`, detail)
                : tell('Nothing to download yet', 'Add something to work on first', true),
        );
    const items = action.items.map((item) => {
        if (item.waiting)
            return {
                ...item,
                onSelect: () =>
                    tell('Nothing to download yet', 'Add something to work on first', true),
            };
        const select = item.onSelect;
        return {
            ...item,
            onSelect: select
                ? () => {
                      const done: unknown = select();
                      if (done instanceof Promise)
                          during(done).catch((error: unknown) =>
                              tell(
                                  'Couldn’t download',
                                  error instanceof Error ? sentenceOf(error) : item.label,
                                  true,
                              ),
                          );
                  }
                : fallback(item.label, `${name} · ${item.label}`),
        };
    });
    return {
        ...action,
        items: items.length
            ? items
            : [{ label: action.label, onSelect: fallback(action.label, name) }],
    };
}
