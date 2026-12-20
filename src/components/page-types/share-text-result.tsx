import { Link01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { StatusNote } from '@/components/ui/code';
import { ShareLinkPreview } from '@/components/ui/overlays';
import { PostActions, PostCard, PostList } from '@/components/ui/social';
import type { MadeLink } from '@/hooks/use-share-link';

export function ShareTextResult({
    title,
    preview,
    characters,
    format,
    made,
    busy,
    problem,
    ready,
    onCreate,
    onCopy,
    onStop,
}: {
    title: string;
    preview: string;
    characters: number;
    format: string;
    made: MadeLink | null;
    busy: boolean;
    problem: string;
    ready: boolean;
    onCreate: () => void;
    onCopy: () => void;
    onStop: () => void;
}) {
    return (
        <PostList>
            <PostCard author={title || 'Untitled'} count={characters} limit={1_000_000}>
                {preview}
            </PostCard>
            {made ? (
                <ShareLinkPreview
                    url={made.url}
                    qr={made.qr}
                    note={made.note}
                    change="Stop link"
                    onCopy={onCopy}
                    onChange={onStop}
                />
            ) : (
                <PostActions>
                    <Button
                        variant="primary"
                        size="sm"
                        disabled={!ready || busy}
                        onClick={onCreate}
                    >
                        <HugeiconsIcon icon={Link01Icon} />
                        Create link
                    </Button>
                    <StatusNote>
                        {format} · stored on the DevTools server until it expires
                    </StatusNote>
                </PostActions>
            )}
            {problem ? <StatusNote>{problem}</StatusNote> : null}
        </PostList>
    );
}
