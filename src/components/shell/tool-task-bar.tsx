import {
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
    MoreHorizontalIcon,
    RedoIcon,
    Share08Icon,
    SourceCodeIcon,
    StarIcon,
    UndoIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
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
    BarActions,
    BarDivider,
    BarSpacer,
    FileChip,
    MenuButton,
    TaskBar,
    TaskTitle,
} from '@/components/ui/workspace';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { ArrowLeft02Icon } from '@/lib/arrow-icons';
import { t } from '@/lib/language';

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
    mainAction: ComponentProps<typeof MenuButton>;
    ready?: boolean;
    readOnly?: boolean;
    onOpenCopy?: () => void;
    canUndo?: boolean;
    canRedo?: boolean;
    sideShown?: boolean;
    onUndo?: () => void;
    onRedo?: () => void;
    onApi?: () => void;
    apiOpen?: boolean;
    onSave?: () => void;
    onSaveTo?: (place: SavePlace) => void;
    onShare?: () => void;
    history?: ToolHistory;
    external?: boolean;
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
    sideShown,
    onUndo,
    onRedo,
    onApi,
    apiOpen,
    onSave,
    onSaveTo,
    onShare,
    history,
    external = false,
}: ToolTaskBarProps) {
    const { toolId } = useParams({ strict: false });
    const favourites = useFavourites();
    const favourite = toolId ? favourites.has(toolId) : false;
    const favouriteLabel = favourite ? 'Remove from Favorites' : 'Add to Favorites';
    const toggleFavourite = () => {
        if (toolId) favourites.toggle(toolId);
    };
    const chat = useChatLink();
    const fromChat = chat?.closable ? (
        <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('Close the tool')}
            onClick={chat.onBack}
        >
            <HugeiconsIcon icon={Cancel01Icon} />
        </Button>
    ) : chat ? (
        <>
            <Button
                variant="ghost"
                size="sm"
                aria-label={t('Back to the chat')}
                onClick={chat.onBack}
            >
                <HugeiconsIcon icon={ArrowLeft02Icon} />
                {size === 'phone' ? null : t('Chat')}
            </Button>
        </>
    ) : null;
    const chatBadge =
        chat && size !== 'phone' ? (
            <Badge tone="ai">
                <HugeiconsIcon icon={SparklesIcon} />
                {t('From chat')}
            </Badge>
        ) : null;
    const sendToChat = chat ? (
        <Button
            variant="primary"
            size={size === 'desktop' ? 'default' : 'icon-sm'}
            aria-label={size === 'desktop' ? undefined : t('Send to chat')}
            disabled={!ready}
            onClick={chat.onSend}
        >
            <HugeiconsIcon icon={SentIcon} />
            {size === 'desktop' ? t('Send to chat') : null}
        </Button>
    ) : null;
    const undoable = canUndo || history?.canUndo;
    const redoable = canRedo || history?.canRedo;
    const undo = history && !canUndo ? history.undo : onUndo;
    const redo = history && !canRedo ? history.redo : onRedo;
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
            <TaskBar external={external}>
                <TaskTitle title={title} items={tasks} />
                <Badge>
                    <HugeiconsIcon icon={ViewIcon} />
                    {t('Shared · read-only')}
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
                    aria-label={phone ? t('Open a copy') : undefined}
                    onClick={onOpenCopy}
                >
                    <HugeiconsIcon icon={Copy01Icon} />
                    {phone ? null : t('Open a copy')}
                </Button>
            </TaskBar>
        );
    }
    if (size === 'phone') {
        return (
            <TaskBar external={external}>
                {fromChat}
                <TaskTitle title={title} items={tasks} />
                {toolId ? (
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
                <BarSpacer />
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('Undo')}
                    disabled={!ready || !undoable}
                    onClick={undo}
                >
                    <HugeiconsIcon icon={UndoIcon} />
                </Button>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label={t('More actions')}>
                            <HugeiconsIcon icon={MoreHorizontalIcon} />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" fit>
                        <DropdownMenuItem disabled={!redoable} onSelect={redo}>
                            <HugeiconsIcon icon={RedoIcon} />
                            {t('Redo')}
                        </DropdownMenuItem>
                        {onApi ? (
                            <DropdownMenuItem onSelect={onApi}>
                                <HugeiconsIcon icon={SourceCodeIcon} />
                                {t('API')}
                            </DropdownMenuItem>
                        ) : null}
                        {saveItems.map((item) => (
                            <DropdownMenuItem
                                key={item.label}
                                disabled={!ready}
                                onSelect={item.onSelect}
                            >
                                <HugeiconsIcon icon={item.icon} />
                                {t(item.label)}
                            </DropdownMenuItem>
                        ))}
                        <DropdownMenuItem disabled={!ready} onSelect={onShare}>
                            <HugeiconsIcon icon={Share08Icon} />
                            {t('Share')}
                        </DropdownMenuItem>
                        {history ? <HistorySection history={history} /> : null}
                    </DropdownMenuContent>
                </DropdownMenu>
                {sendToChat ?? (
                    <MenuButton icon={Download04Icon} compact disabled={!ready} {...mainAction} />
                )}
            </TaskBar>
        );
    }
    const tablet = size === 'tablet';
    const compact = tablet && Boolean(chat);
    const actions = (
        <>
            <MenuButton
                variant="outline"
                compact={compact}
                label="Save"
                icon={Bookmark02Icon}
                disabled={!ready}
                items={saveItems}
            />
            <Button
                size={compact ? 'icon-sm' : 'default'}
                aria-label={compact ? t('Share') : undefined}
                disabled={!ready}
                onClick={onShare}
            >
                <HugeiconsIcon icon={Share08Icon} />
                {compact ? null : t('Share')}
            </Button>
            {sendToChat}
            <MenuButton
                icon={Download04Icon}
                disabled={!ready}
                {...mainAction}
                {...(chat ? { variant: 'ghost' as const, compact: true } : {})}
            />
        </>
    );
    return (
        <TaskBar external={external}>
            {fromChat}
            <TaskTitle title={title} items={tasks} />
            {toolId ? (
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
            {chatBadge}
            {file && !tablet ? (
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
                aria-label={t('Undo')}
                disabled={!ready || !undoable}
                onClick={undo}
            >
                <HugeiconsIcon icon={UndoIcon} />
            </Button>
            <Button
                variant="ghost"
                size="icon"
                aria-label={t('Redo')}
                disabled={!redoable}
                onClick={redo}
            >
                <HugeiconsIcon icon={RedoIcon} />
            </Button>
            {history ? <HistoryMenu history={history} compact /> : null}
            {onApi ? (
                <Button
                    variant={apiOpen ? 'outline' : 'ghost'}
                    size={tablet ? 'icon' : 'default'}
                    aria-label={tablet ? 'API' : undefined}
                    aria-pressed={apiOpen ?? false}
                    onClick={onApi}
                >
                    <HugeiconsIcon icon={SourceCodeIcon} />
                    {tablet ? null : 'API'}
                </Button>
            ) : null}
            <BarDivider />
            {chat ? actions : <BarActions>{actions}</BarActions>}
        </TaskBar>
    );
}
