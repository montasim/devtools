import {
    ArrowLeft02Icon,
    Cancel01Icon,
    Bookmark02Icon,
    SentIcon,
    SparklesIcon,
    CloudUploadIcon,
    DropboxIcon,
    GoogleDriveIcon,
    Copy01Icon,
    ViewIcon,
    Download04Icon,
    HelpCircleIcon,
    MoreHorizontalIcon,
    RedoIcon,
    Share08Icon,
    SourceCodeIcon,
    StarIcon,
    UndoIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { PanelRightIcon } from '@/lib/icons';
import { useParams } from '@tanstack/react-router';
import type { ComponentProps } from 'react';

import { useChatLink } from '@/hooks/use-chat-link';
import { useFavourites } from '@/hooks/use-favourites';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { HistoryMenu, HistorySection } from '@/components/ui/history';
import type { ToolHistory } from '@/hooks/use-tool-history';
import {
    BarDivider,
    BarSpacer,
    FileChip,
    SplitButton,
    TaskBar,
    TaskTitle,
} from '@/components/ui/workspace';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

export type SavePlace = 'google-drive' | 'onedrive' | 'dropbox';

const SAVE_PLACES = [
    { place: 'google-drive', label: 'Save to Google Drive', icon: GoogleDriveIcon },
    { place: 'onedrive', label: 'Save to OneDrive', icon: CloudUploadIcon },
    { place: 'dropbox', label: 'Save to Dropbox', icon: DropboxIcon },
] as const;

type ToolTaskBarProps = {
    size: WorkspaceSize;
    title: string;
    tasks: ComponentProps<typeof TaskTitle>['items'];
    file?: ComponentProps<typeof FileChip>;
    mainAction: ComponentProps<typeof SplitButton>;
    ready?: boolean;
    readOnly?: boolean;
    onOpenCopy?: () => void;
    canUndo?: boolean;
    canRedo?: boolean;
    inspectorOpen?: boolean;
    sideShown?: boolean;
    onToggleInspector?: () => void;
    onUndo?: () => void;
    onRedo?: () => void;
    onGuide?: () => void;
    onApi?: () => void;
    apiOpen?: boolean;
    onSave?: () => void;
    onSaveTo?: (place: SavePlace) => void;
    onShare?: () => void;
    history?: ToolHistory;
};

export function ToolTaskBar({
    size,
    title,
    tasks,
    file,
    mainAction,
    ready = true,
    readOnly,
    onOpenCopy,
    canUndo,
    canRedo,
    inspectorOpen,
    sideShown,
    onToggleInspector,
    onUndo,
    onRedo,
    onGuide,
    onApi,
    apiOpen,
    onSave,
    onSaveTo,
    onShare,
    history,
}: ToolTaskBarProps) {
    const { toolId } = useParams({ strict: false });
    const favourites = useFavourites();
    const favourite = toolId ? favourites.has(toolId) : false;
    const favouriteLabel = favourite ? 'Remove from Favourites' : 'Add to Favourites';
    const toggleFavourite = () => {
        if (toolId) favourites.toggle(toolId);
    };
    const chat = useChatLink();
    const fromChat = chat?.closable ? (
        <Button variant="ghost" size="icon-sm" aria-label="Close the tool" onClick={chat.onBack}>
            <HugeiconsIcon icon={Cancel01Icon} />
        </Button>
    ) : chat ? (
        <>
            <Button variant="ghost" size="sm" aria-label="Back to the chat" onClick={chat.onBack}>
                <HugeiconsIcon icon={ArrowLeft02Icon} />
                {size === 'phone' ? null : 'Chat'}
            </Button>
        </>
    ) : null;
    const chatBadge =
        chat && size !== 'phone' ? (
            <Badge tone="ai">
                <HugeiconsIcon icon={SparklesIcon} />
                From chat
            </Badge>
        ) : null;
    const sendToChat = chat ? (
        <Button
            variant="primary"
            size={size === 'desktop' ? 'default' : 'icon-sm'}
            aria-label={size === 'desktop' ? undefined : 'Send to chat'}
            disabled={!ready}
            onClick={chat.onSend}
        >
            <HugeiconsIcon icon={SentIcon} />
            {size === 'desktop' ? 'Send to chat' : null}
        </Button>
    ) : null;
    const undoable = history ? history.canUndo : canUndo;
    const redoable = history ? history.canRedo : canRedo;
    const undo = history ? history.undo : onUndo;
    const redo = history ? history.redo : onRedo;
    const saveItems = [
        { label: 'Save to Library', icon: Bookmark02Icon, onSelect: onSave },
        ...SAVE_PLACES.map((item) => ({
            label: item.label,
            icon: item.icon,
            onSelect: () => onSaveTo?.(item.place),
        })),
    ];
    if (readOnly) {
        const phone = size === 'phone';
        return (
            <TaskBar>
                <TaskTitle title={title} items={tasks} />
                <Badge>
                    <HugeiconsIcon icon={ViewIcon} />
                    Shared · read-only
                </Badge>
                {file && !phone ? (
                    <FileChip
                        {...file}
                        onRemove={undefined}
                        detail={sideShown ? undefined : file.detail}
                    />
                ) : null}
                <BarSpacer />
                <Button
                    variant="primary"
                    size={phone ? 'icon' : 'default'}
                    aria-label={phone ? 'Open a copy' : undefined}
                    onClick={onOpenCopy}
                >
                    <HugeiconsIcon icon={Copy01Icon} />
                    {phone ? null : 'Open a copy'}
                </Button>
            </TaskBar>
        );
    }
    if (size === 'phone') {
        return (
            <TaskBar>
                {fromChat}
                <TaskTitle title={title} items={tasks} />
                <BarSpacer />
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Undo"
                    disabled={!ready || !undoable}
                    onClick={undo}
                >
                    <HugeiconsIcon icon={UndoIcon} />
                </Button>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label="More actions">
                            <HugeiconsIcon icon={MoreHorizontalIcon} />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" fit>
                        <DropdownMenuItem disabled={!redoable} onSelect={redo}>
                            <HugeiconsIcon icon={RedoIcon} />
                            Redo
                        </DropdownMenuItem>
                        {toolId ? (
                            <DropdownMenuItem onSelect={toggleFavourite}>
                                <HugeiconsIcon icon={StarIcon} />
                                {favouriteLabel}
                            </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuItem onSelect={onGuide}>
                            <HugeiconsIcon icon={HelpCircleIcon} />
                            Guide
                        </DropdownMenuItem>
                        {onApi ? (
                            <DropdownMenuItem onSelect={onApi}>
                                <HugeiconsIcon icon={SourceCodeIcon} />
                                API
                            </DropdownMenuItem>
                        ) : null}
                        {saveItems.map((item) => (
                            <DropdownMenuItem
                                key={item.label}
                                disabled={!ready}
                                onSelect={item.onSelect}
                            >
                                <HugeiconsIcon icon={item.icon} />
                                {item.label}
                            </DropdownMenuItem>
                        ))}
                        <DropdownMenuItem disabled={!ready} onSelect={onShare}>
                            <HugeiconsIcon icon={Share08Icon} />
                            Share
                        </DropdownMenuItem>
                        {history ? <HistorySection history={history} /> : null}
                    </DropdownMenuContent>
                </DropdownMenu>
                {sendToChat ?? (
                    <Button
                        variant="primary"
                        size="icon-sm"
                        aria-label={mainAction.label}
                        disabled={!ready}
                        onClick={mainAction.onClick}
                    >
                        <HugeiconsIcon icon={mainAction.icon ?? Download04Icon} />
                    </Button>
                )}
            </TaskBar>
        );
    }
    const compact = size === 'tablet';
    return (
        <TaskBar>
            {fromChat}
            <TaskTitle title={title} items={tasks} />
            {chatBadge}
            {file ? (
                <FileChip
                    {...file}
                    onRemove={chat ? undefined : file.onRemove}
                    detail={sideShown ? undefined : file.detail}
                />
            ) : null}
            <BarSpacer />
            <Button
                variant="ghost"
                size="icon"
                aria-label="Undo"
                disabled={!ready || !undoable}
                onClick={undo}
            >
                <HugeiconsIcon icon={UndoIcon} />
            </Button>
            <Button
                variant="ghost"
                size="icon"
                aria-label="Redo"
                disabled={!redoable}
                onClick={redo}
            >
                <HugeiconsIcon icon={RedoIcon} />
            </Button>
            {history ? <HistoryMenu history={history} compact /> : null}
            <BarDivider />
            {compact ? (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label="More actions">
                            <HugeiconsIcon icon={MoreHorizontalIcon} />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" fit>
                        {toolId ? (
                            <DropdownMenuItem onSelect={toggleFavourite}>
                                <HugeiconsIcon icon={StarIcon} />
                                {favouriteLabel}
                            </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuItem onSelect={onGuide}>
                            <HugeiconsIcon icon={HelpCircleIcon} />
                            Guide
                        </DropdownMenuItem>
                        {onApi ? (
                            <DropdownMenuItem onSelect={onApi}>
                                <HugeiconsIcon icon={SourceCodeIcon} />
                                {apiOpen ? 'Hide the API' : 'API'}
                            </DropdownMenuItem>
                        ) : null}
                    </DropdownMenuContent>
                </DropdownMenu>
            ) : null}
            {toolId && !compact ? (
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={favouriteLabel}
                    title={favouriteLabel}
                    aria-pressed={favourite}
                    onClick={toggleFavourite}
                >
                    <HugeiconsIcon icon={StarIcon} fill={favourite ? 'currentColor' : 'none'} />
                </Button>
            ) : null}
            {compact ? null : (
                <Button variant="ghost" onClick={onGuide}>
                    <HugeiconsIcon icon={HelpCircleIcon} />
                    Guide
                </Button>
            )}
            {onApi && !compact ? (
                <Button variant="ghost" aria-pressed={apiOpen ?? false} onClick={onApi}>
                    <HugeiconsIcon icon={SourceCodeIcon} />
                    API
                </Button>
            ) : null}
            <SplitButton
                variant="outline"
                compact={compact}
                label="Save"
                icon={Bookmark02Icon}
                menuLabel="More ways to save"
                disabled={!ready}
                onClick={onSave}
                items={saveItems}
            />
            <Button
                size={compact ? 'icon-sm' : 'default'}
                aria-label={compact ? 'Share' : undefined}
                disabled={!ready}
                onClick={onShare}
            >
                <HugeiconsIcon icon={Share08Icon} />
                {compact ? null : 'Share'}
            </Button>
            {compact && onToggleInspector ? (
                <Button
                    size="icon-sm"
                    aria-label="Show the inspector"
                    aria-pressed={inspectorOpen ?? false}
                    onClick={onToggleInspector}
                >
                    <HugeiconsIcon icon={PanelRightIcon} />
                </Button>
            ) : null}
            {sendToChat}
            {chat ? (
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={mainAction.label}
                    disabled={!ready}
                    onClick={mainAction.onClick}
                >
                    <HugeiconsIcon icon={Download04Icon} />
                </Button>
            ) : (
                <SplitButton icon={Download04Icon} disabled={!ready} {...mainAction} />
            )}
        </TaskBar>
    );
}
